import { createHash } from 'node:crypto';
import { MOOD_BY_KEY, type MoodDimension } from '../moods';
import type { Repositories } from './db/repositories';
import type { PlaylistStatus, Track } from './db/schema';

/** Playlists smaller than this aren't worth syncing — skipped by the writer. */
export const DEFAULT_MIN_SIZE = 3;

export interface PlaylistTrackLite {
	id: string;
	title: string;
	artist: string;
	durationSec: number | null;
}

/** The full picture for one playlist: its desired contents and the diff vs. what was last written. */
export interface PlaylistPlan {
	playlistId: string;
	name: string;
	moodKey: MoodDimension | null;
	color: string | null;
	status: PlaylistStatus;
	desired: PlaylistTrackLite[];
	toAdd: PlaylistTrackLite[];
	toRemove: PlaylistTrackLite[];
	unchangedCount: number;
	minSize: number;
	belowMinSize: boolean;
	/** Tracks that would be added or removed on the next sync. */
	pendingCount: number;
}

export interface ApplyResult {
	synced: number;
	skipped: number;
	added: number;
	removed: number;
}

function lite(t: Track): PlaylistTrackLite {
	return { id: t.id, title: t.title, artist: t.artist, durationSec: t.durationSec };
}

/** Hash of the ordered membership — lets a write_op record exactly what was committed. */
function membershipHash(trackIds: string[]): string {
	return createHash('sha256').update(trackIds.join('\n')).digest('hex').slice(0, 16);
}

/**
 * Ensure every visible category has an app-made playlist, then compute each one's plan:
 * the desired membership (its confirmed tracks) and the diff against the last synced
 * snapshot. Pure/read-only except for the idempotent playlist creation — safe to call
 * on every page load.
 */
export function planPlaylists(repos: Repositories, userId: string): PlaylistPlan[] {
	const tracksById = new Map(repos.tracks.listByUser(userId).map((t) => [t.id, t]));
	const categories = repos.categories.listByUser(userId).filter((c) => !c.hidden);

	const plans: PlaylistPlan[] = [];
	for (const cat of categories) {
		const playlist = repos.playlists.ensureForCategory(userId, cat.id, cat.name, DEFAULT_MIN_SIZE);

		const desired = repos.assignments
			.listByCategory(cat.id)
			.filter((a) => a.status === 'confirmed')
			.map((a) => tracksById.get(a.trackId))
			.filter((t): t is Track => !!t)
			.sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
			.map(lite);

		const desiredIds = new Set(desired.map((t) => t.id));
		const writtenIds = repos.playlistTracks.writtenTrackIds(playlist.id);

		const toAdd = desired.filter((t) => !writtenIds.has(t.id));
		const toRemove = [...writtenIds]
			.filter((id) => !desiredIds.has(id))
			.map((id) => tracksById.get(id))
			.filter((t): t is Track => !!t)
			.map(lite);
		const unchangedCount = desired.length - toAdd.length;

		plans.push({
			playlistId: playlist.id,
			name: playlist.name,
			moodKey: cat.moodKey,
			color: cat.color,
			status: playlist.status,
			desired,
			toAdd,
			toRemove,
			unchangedCount,
			minSize: playlist.minSize,
			belowMinSize: desired.length < playlist.minSize,
			pendingCount: toAdd.length + toRemove.length
		});
	}
	return plans;
}

/**
 * The safe writer. Applies every pending plan in one pass:
 *  - a playlist below its min size is skipped (logged, not written);
 *  - a playlist with no pending change and already synced is left untouched (so running
 *    this twice is a no-op — the diff drives the work, nothing is rewritten blindly);
 *  - otherwise its membership is committed to match the desired set, status → synced, and
 *    an append-only write_op records what happened.
 * Playlists Moodshelf didn't create are never touched.
 */
export function applyPlaylists(repos: Repositories, userId: string): ApplyResult {
	const result: ApplyResult = { synced: 0, skipped: 0, added: 0, removed: 0 };

	for (const plan of planPlaylists(repos, userId)) {
		const playlist = repos.playlists.get(plan.playlistId);
		if (!playlist || !playlist.createdByApp) continue;

		if (plan.belowMinSize) {
			if (plan.status !== 'synced') {
				repos.writeOps.log(userId, {
					opType: 'sync_playlist',
					target: plan.name,
					status: 'skipped',
					error: `below min size (${plan.desired.length}/${plan.minSize})`
				});
				result.skipped++;
			}
			continue;
		}

		if (plan.pendingCount === 0 && plan.status === 'synced') continue;

		const ids = plan.desired.map((t) => t.id);
		repos.playlistTracks.commitMembership(plan.playlistId, ids);
		repos.playlists.setStatus(plan.playlistId, 'synced');
		repos.writeOps.log(userId, {
			opType: 'sync_playlist',
			target: plan.name,
			payloadHash: membershipHash(ids),
			status: 'done'
		});
		result.synced++;
		result.added += plan.toAdd.length;
		result.removed += plan.toRemove.length;
	}
	return result;
}

function hhmmss(durationSec: number | null): number {
	return durationSec && durationSec > 0 ? Math.round(durationSec) : -1;
}

/**
 * Export one playlist as Extended M3U (the current desired membership). A real, portable
 * artifact the user can open in any player — the demo's stand-in for a provider write.
 */
export function playlistToM3U(repos: Repositories, userId: string, playlistId: string): string {
	const plans = planPlaylists(repos, userId);
	const plan = plans.find((p) => p.playlistId === playlistId);
	if (!plan) return '#EXTM3U\n';
	const lines = ['#EXTM3U', `#PLAYLIST:${plan.name}`];
	for (const t of plan.desired) {
		lines.push(`#EXTINF:${hhmmss(t.durationSec)},${t.artist} - ${t.title}`);
		lines.push(`${t.artist} - ${t.title}`.replace(/[\\/:*?"<>|]/g, '_'));
	}
	return lines.join('\n') + '\n';
}

/** A friendly label for a playlist's mood, for the UI. */
export function playlistMoodLabel(moodKey: MoodDimension | null): string | null {
	return moodKey ? MOOD_BY_KEY[moodKey].label : null;
}
