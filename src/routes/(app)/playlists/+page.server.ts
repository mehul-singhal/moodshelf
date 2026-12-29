import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { planPlaylists, applyPlaylists } from '../../../lib/server/playlists';
import { hasMacTarget, pushPlaylistsToMac } from '../../../lib/server/providers/mac/pushPlaylists';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) return { seeded: false, plans: [], recentOps: [], macTarget: false };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	if (!analyzed) return { seeded: false, plans: [], recentOps: [], macTarget: false };
	return {
		seeded: true,
		plans: planPlaylists(repos, locals.user.id),
		recentOps: repos.writeOps.listByUser(locals.user.id, 8),
		macTarget: hasMacTarget(repos, locals.user.id)
	};
};

export const actions: Actions = {
	/** The one confirmation: apply every pending plan with the safe writer (DB snapshot + M3U). */
	sync: ({ locals }) => {
		if (!locals.user) return fail(401);
		const result = applyPlaylists(getRepositories(), locals.user.id);
		return {
			synced: result.synced,
			added: result.added,
			removed: result.removed,
			skipped: result.skipped
		};
	},

	/** Push the mood playlists into Music.app (macOS only), behind explicit confirmation. */
	pushMac: async ({ locals }) => {
		if (!locals.user) return fail(401);
		const result = await pushPlaylistsToMac(getRepositories(), locals.user.id);
		return { pushed: result.written, pushedTracks: result.tracks, pushSkipped: result.skipped };
	}
};
