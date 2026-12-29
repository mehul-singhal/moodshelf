import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';

export type AnalyzeRunStatus = 'running' | 'done' | 'error' | 'cancelled';

export interface AnalyzeRun {
	id: string;
	userId: string;
	status: AnalyzeRunStatus;
	done: number;
	total: number;
	model: string | null;
	error: string | null;
	startedAt: number;
	updatedAt: number;
	finishedAt: number | null;
}

interface AnalyzeRunRow {
	id: string;
	user_id: string;
	status: string;
	done: number;
	total: number;
	model: string | null;
	error: string | null;
	started_at: number;
	updated_at: number;
	finished_at: number | null;
}

function toRun(row: AnalyzeRunRow): AnalyzeRun {
	return {
		id: row.id,
		userId: row.user_id,
		status: row.status as AnalyzeRunStatus,
		done: row.done,
		total: row.total,
		model: row.model,
		error: row.error,
		startedAt: row.started_at,
		updatedAt: row.updated_at,
		finishedAt: row.finished_at
	};
}

export interface AnalyzeRunsRepository {
	start(userId: string, input: { total: number; model: string | null }): string;
	progress(id: string, done: number): void;
	finish(id: string, status: 'done' | 'error' | 'cancelled', error?: string | null): void;
	latest(userId: string): AnalyzeRun | null;
	/** Mark any still-`running` rows for this user as errored (abandoned by a restart). */
	markStale(userId: string): void;
}

export function createAnalyzeRunsRepository(db: DB): AnalyzeRunsRepository {
	const insert = db.prepare(
		`INSERT INTO analyze_runs (id, user_id, status, done, total, model, error, started_at, updated_at, finished_at)
		 VALUES (@id, @userId, 'running', 0, @total, @model, NULL, @ts, @ts, NULL)`
	);
	const progressStmt = db.prepare('UPDATE analyze_runs SET done = ?, updated_at = ? WHERE id = ?');
	const finishStmt = db.prepare(
		'UPDATE analyze_runs SET status = ?, error = ?, updated_at = ?, finished_at = ? WHERE id = ?'
	);
	const latestStmt = db.prepare(
		'SELECT * FROM analyze_runs WHERE user_id = ? ORDER BY started_at DESC LIMIT 1'
	);
	const staleStmt = db.prepare(
		`UPDATE analyze_runs SET status = 'error', error = 'interrupted', updated_at = ?, finished_at = ?
		 WHERE user_id = ? AND status = 'running'`
	);

	return {
		start(userId, { total, model }) {
			const id = randomUUID();
			insert.run({ id, userId, total, model, ts: Date.now() });
			return id;
		},
		progress(id, done) {
			progressStmt.run(done, Date.now(), id);
		},
		finish(id, status, error = null) {
			finishStmt.run(status, error, Date.now(), Date.now(), id);
		},
		latest(userId) {
			const row = latestStmt.get(userId) as AnalyzeRunRow | undefined;
			return row ? toRun(row) : null;
		},
		markStale(userId) {
			const now = Date.now();
			staleStmt.run(now, now, userId);
		}
	};
}
