import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { PlaylistTrack } from '../schema';

interface PlaylistTrackRow {
	id: string;
	playlist_id: string;
	track_id: string;
	position: number;
	written: number;
}

function toPlaylistTrack(row: PlaylistTrackRow): PlaylistTrack {
	return {
		id: row.id,
		playlistId: row.playlist_id,
		trackId: row.track_id,
		position: row.position,
		written: row.written === 1
	};
}

export interface PlaylistTracksRepository {
	listByPlaylist(playlistId: string): PlaylistTrack[];
	/** Track ids already committed (written = 1) — the last synced snapshot. */
	writtenTrackIds(playlistId: string): Set<string>;
	/**
	 * Replace the playlist's membership with exactly `trackIds` (in order) and mark them
	 * written. Runs in one transaction so a sync is all-or-nothing. Idempotent: calling
	 * it again with the same ids leaves the same rows.
	 */
	commitMembership(playlistId: string, trackIds: string[]): void;
}

export function createPlaylistTracksRepository(db: DB): PlaylistTracksRepository {
	const byPlaylist = db.prepare(
		'SELECT * FROM playlist_tracks WHERE playlist_id = ? ORDER BY position'
	);
	const writtenIds = db.prepare(
		'SELECT track_id FROM playlist_tracks WHERE playlist_id = ? AND written = 1'
	);
	const deleteAll = db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ?');
	const insert = db.prepare(
		`INSERT INTO playlist_tracks (id, playlist_id, track_id, position, written)
		 VALUES (@id, @playlistId, @trackId, @position, 1)`
	);

	const commit = db.transaction((playlistId: string, trackIds: string[]) => {
		deleteAll.run(playlistId);
		trackIds.forEach((trackId, position) => {
			insert.run({ id: randomUUID(), playlistId, trackId, position });
		});
	});

	return {
		listByPlaylist(playlistId) {
			return (byPlaylist.all(playlistId) as PlaylistTrackRow[]).map(toPlaylistTrack);
		},
		writtenTrackIds(playlistId) {
			const rows = writtenIds.all(playlistId) as { track_id: string }[];
			return new Set(rows.map((r) => r.track_id));
		},
		commitMembership(playlistId, trackIds) {
			commit(playlistId, trackIds);
		}
	};
}
