import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { getRepositories } from '../../../../../../lib/server/db';
import { planPlaylists, playlistToM3U } from '../../../../../../lib/server/playlists';

/** Download one playlist as an Extended M3U file — a real, portable artifact. */
export const GET: RequestHandler = ({ params, locals }) => {
	if (!locals.user) error(401, 'Not signed in');
	const repos = getRepositories();
	const plan = planPlaylists(repos, locals.user.id).find((p) => p.playlistId === params.id);
	if (!plan) error(404, 'Playlist not found');

	const body = playlistToM3U(repos, locals.user.id, params.id);
	const filename = plan.name.replace(/[^\w.-]+/g, '_').toLowerCase() || 'playlist';
	return new Response(body, {
		headers: {
			'content-type': 'audio/x-mpegurl; charset=utf-8',
			'content-disposition': `attachment; filename="${filename}.m3u"`
		}
	});
};
