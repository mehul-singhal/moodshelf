import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { getInbox } from '../../../lib/server/library';
import { analyzeNewTracks } from '../../../lib/server/mood/analyze';
import { getActiveModel } from '../../../lib/server/ai/config';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) return { seeded: false, inbox: [] };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	return { seeded: analyzed, inbox: getInbox(repos, locals.user.id) };
};

export const actions: Actions = {
	/** Demo: simulate a sync bringing in new songs (they land unanalyzed in the inbox). */
	inject: ({ locals }) => {
		if (!locals.user) return fail(401);
		// Imported lazily so the demo helper never ships in a non-demo build path.
		return import('../../../lib/server/providers/demo/newArrivals').then(
			({ injectDemoNewSongs }) => {
				const added = injectDemoNewSongs(getRepositories(), locals.user!.id);
				return { injected: added };
			}
		);
	},

	/**
	 * Sort the inbox: analyze only the new (unscored) tracks. Uses the active model only
	 * when it's free (local) — a paid model is never charged silently from here.
	 */
	sort: async ({ locals }) => {
		if (!locals.user) return fail(401);
		const repos = getRepositories();
		const model = getActiveModel(repos, locals.user.id);
		const freeModel = model && !model.paid ? model : null;
		const stats = await analyzeNewTracks(repos, locals.user.id, freeModel);
		return { sorted: stats.scored, confident: stats.sorted, review: stats.needsReview };
	}
};
