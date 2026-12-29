import type { Repositories } from '../../db/repositories';
import { planPlaylists } from '../../playlists';
import { writeMacPlaylist, playlistName } from './write';

export interface PushResult {
	/** Playlists written to Music.app. */
	written: number;
	/** Playlists skipped (below min size, or no Mac tracks in them). */
	skipped: number;
	/** Total tracks written across all playlists. */
	tracks: number;
}

/** True when there's a Mac library to push playlists into. */
export function hasMacTarget(repos: Repositories, userId: string): boolean {
	return repos.connections.listByUser(userId).some((c) => c.providerType === 'mac');
}

/**
 * Write each category playlist into Music.app as a namespaced "Moodshelf – …" playlist,
 * using the Mac tracks' persistent IDs. Mirrors the desired membership (create/replace),
 * records the DB snapshot + a write_op per playlist, and skips anything below min size or
 * with no Mac tracks. The caller gates this behind the user's explicit confirmation.
 */
export async function pushPlaylistsToMac(repos: Repositories, userId: string): Promise<PushResult> {
	const macConn = repos.connections.listByUser(userId).find((c) => c.providerType === 'mac');
	const result: PushResult = { written: 0, skipped: 0, tracks: 0 };
	if (!macConn) return result;

	const pidByTrack = new Map(repos.tracks.listByUser(userId).map((t) => [t.id, t.providerTrackId]));
	const macTrackIds = new Set(
		repos.tracks
			.listByUser(userId)
			.filter((t) => t.connectionId === macConn.id)
			.map((t) => t.id)
	);

	for (const plan of planPlaylists(repos, userId)) {
		if (plan.belowMinSize) {
			result.skipped++;
			continue;
		}
		const ids = plan.desired
			.filter((t) => macTrackIds.has(t.id))
			.map((t) => pidByTrack.get(t.id))
			.filter((id): id is string => !!id);
		if (ids.length === 0) {
			result.skipped++;
			continue;
		}

		try {
			const n = await writeMacPlaylist(playlistName(plan.name), ids);
			repos.playlistTracks.commitMembership(
				plan.playlistId,
				plan.desired.map((t) => t.id)
			);
			repos.playlists.setStatus(plan.playlistId, 'synced');
			repos.writeOps.log(userId, {
				opType: 'sync_playlist',
				connectionId: macConn.id,
				target: `Apple Music · ${plan.name}`,
				status: 'done'
			});
			result.written++;
			result.tracks += n;
		} catch (e) {
			repos.writeOps.log(userId, {
				opType: 'sync_playlist',
				connectionId: macConn.id,
				target: `Apple Music · ${plan.name}`,
				status: 'error',
				error: e instanceof Error ? e.message : String(e)
			});
			result.skipped++;
		}
	}
	return result;
}
