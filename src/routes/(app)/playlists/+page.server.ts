import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { planPlaylists, applyPlaylists } from '../../../lib/server/playlists';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) return { seeded: false, plans: [], recentOps: [] };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	if (!analyzed) return { seeded: false, plans: [], recentOps: [] };
	return {
		seeded: true,
		plans: planPlaylists(repos, locals.user.id),
		recentOps: repos.writeOps.listByUser(locals.user.id, 8)
	};
};

export const actions: Actions = {
	/** The one confirmation: apply every pending plan with the safe writer. */
	sync: ({ locals }) => {
		if (!locals.user) return fail(401);
		const result = applyPlaylists(getRepositories(), locals.user.id);
		return { synced: result.synced, added: result.added, removed: result.removed, skipped: result.skipped };
	}
};
