import type { RequestHandler } from './$types';
import { error, json } from '@sveltejs/kit';
import { getRepositories } from '../../../../lib/server/db';
import { estimateAnalysis } from '../../../../lib/server/mood/analyze';
import { getActiveModel } from '../../../../lib/server/ai/config';
import {
	startAnalyze,
	getAnalyzeStatus,
	requestCancel,
	type JobScope
} from '../../../../lib/server/mood/analyzeJob';

const SCOPES: JobScope[] = ['all', 'new', 'review', 'reshelve'];

/**
 * Durable analyze control:
 *  - POST ?scope=all|new|review|reshelve starts a run (or returns the one already running).
 *    For a PAID model it first returns a `needsConfirm` estimate; the client re-POSTs with
 *    `?confirm=true`. 'reshelve' re-sorts from stored scores instantly (no AI).
 *  - DELETE cancels the user's running job before its next track.
 *  - GET returns the current run status for the client to poll.
 * Progress lives in the `analyze_runs` row, so it survives reloads, shows in any tab, and a
 * closed tab can't interrupt the run.
 */
export const POST: RequestHandler = ({ locals, url }) => {
	if (!locals.user) error(401);
	const repos = getRepositories();
	const userId = locals.user.id;
	const model = getActiveModel(repos, userId);

	const requested = url.searchParams.get('scope');
	const scope: JobScope = SCOPES.includes(requested as JobScope) ? (requested as JobScope) : 'all';

	// 'reshelve' is AI-free, so it never needs the paid-model cost confirmation.
	if (scope !== 'reshelve' && model?.paid && url.searchParams.get('confirm') !== 'true') {
		return json({
			needsConfirm: true,
			estimate: estimateAnalysis(repos, userId),
			modelLabel: model.label
		});
	}

	return json({ run: startAnalyze(repos, userId, model, scope) });
};

export const DELETE: RequestHandler = ({ locals }) => {
	if (!locals.user) error(401);
	requestCancel(locals.user.id);
	return json({ run: getAnalyzeStatus(getRepositories(), locals.user.id) });
};

export const GET: RequestHandler = ({ locals }) => {
	if (!locals.user) error(401);
	return json({ run: getAnalyzeStatus(getRepositories(), locals.user.id) });
};
