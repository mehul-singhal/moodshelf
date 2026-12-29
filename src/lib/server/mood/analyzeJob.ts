import type { Repositories } from '../db/repositories';
import type { AnalyzeRun } from '../db/repositories/analyzeRuns';
import type { AiModel } from '../ai/types';
import { analyzeScoped, reshelveFromScores, selectScopeTracks, type AnalyzeScope } from './analyze';

/** Scopes the job accepts: the three AI scopes plus an instant, AI-free re-shelve. */
export type JobScope = AnalyzeScope | 'reshelve';

/**
 * Runs re-analysis as a background job, decoupled from the HTTP request that started it.
 * Progress is written to the `analyze_runs` row, so any tab (or a reload, or a server-side
 * trigger) can watch it via `getAnalyzeStatus`. Closing the tab can't corrupt state — the
 * job owns itself; the client only observes.
 *
 * Single-process scope: `active` tracks jobs running in THIS Node process; `cancelling`
 * holds users whose current job has been asked to stop. A row left `running` with no active
 * owner (e.g. a server restart mid-run) is reconciled to `error`.
 */
const active = new Set<string>();
const cancelling = new Set<string>();

/** Current analyze state for a user, reconciling a run abandoned by a restart. */
export function getAnalyzeStatus(repos: Repositories, userId: string): AnalyzeRun | null {
	const run = repos.analyzeRuns.latest(userId);
	if (run?.status === 'running' && !active.has(userId)) {
		repos.analyzeRuns.markStale(userId);
		return repos.analyzeRuns.latest(userId);
	}
	return run;
}

/** True if an analysis for this user is actively running in this process. */
export function isAnalyzing(userId: string): boolean {
	return active.has(userId);
}

/** Ask the user's running job to stop before its next track. No-op if nothing is running. */
export function requestCancel(userId: string): void {
	if (active.has(userId)) cancelling.add(userId);
}

/**
 * Start a job if one isn't already running for the user; returns the current status either
 * way (a double-click just returns the in-flight run). 'reshelve' is instant and runs
 * synchronously (no AI); the AI scopes run detached with ~1%-throttled progress writes.
 */
export function startAnalyze(
	repos: Repositories,
	userId: string,
	model: AiModel | null,
	scope: JobScope = 'all'
): AnalyzeRun | null {
	if (active.has(userId)) return repos.analyzeRuns.latest(userId);

	// Clear anything left dangling by a previous process before starting fresh.
	repos.analyzeRuns.markStale(userId);
	cancelling.delete(userId);

	if (scope === 'reshelve') {
		const total = repos.tracks.countByUser(userId);
		const id = repos.analyzeRuns.start(userId, { total, model: null });
		try {
			reshelveFromScores(repos, userId);
			repos.analyzeRuns.progress(id, total);
			repos.analyzeRuns.finish(id, 'done');
		} catch (e) {
			repos.analyzeRuns.finish(id, 'error', e instanceof Error ? e.message : 'Re-shelve failed.');
		}
		return repos.analyzeRuns.latest(userId);
	}

	const total = selectScopeTracks(repos, userId, scope).length;
	const id = repos.analyzeRuns.start(userId, { total, model: model?.label ?? null });
	active.add(userId);

	const step = Math.max(1, Math.floor(total / 100));
	let lastWritten = 0;

	void analyzeScoped(repos, userId, scope, {
		model,
		isCancelled: () => cancelling.has(userId),
		onProgress: (done) => {
			if (done === total || done - lastWritten >= step) {
				lastWritten = done;
				repos.analyzeRuns.progress(id, done);
			}
		}
	})
		.then(() => repos.analyzeRuns.finish(id, cancelling.has(userId) ? 'cancelled' : 'done'))
		.catch((e: unknown) =>
			repos.analyzeRuns.finish(id, 'error', e instanceof Error ? e.message : 'Analysis failed.')
		)
		.finally(() => {
			active.delete(userId);
			cancelling.delete(userId);
		});

	return repos.analyzeRuns.latest(userId);
}
