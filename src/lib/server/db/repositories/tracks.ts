import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { NewTrack, Track } from '../schema';

interface TrackRow {
	id: string;
	user_id: string;
	connection_id: string;
	provider_track_id: string;
	title: string;
	artist: string;
	album: string | null;
	genre: string | null;
	year: number | null;
	duration_sec: number | null;
	language: string | null;
	cloud_status: string | null;
	identity_hash: string;
	play_count: number;
	skip_count: number;
	last_played_at: number | null;
	date_added: number | null;
	first_seen_at: number;
	created_at: number;
}

function toTrack(row: TrackRow): Track {
	return {
		id: row.id,
		userId: row.user_id,
		connectionId: row.connection_id,
		providerTrackId: row.provider_track_id,
		title: row.title,
		artist: row.artist,
		album: row.album,
		genre: row.genre,
		year: row.year,
		durationSec: row.duration_sec,
		language: row.language,
		cloudStatus: row.cloud_status,
		identityHash: row.identity_hash,
		playCount: row.play_count,
		skipCount: row.skip_count,
		lastPlayedAt: row.last_played_at,
		dateAdded: row.date_added,
		firstSeenAt: row.first_seen_at,
		createdAt: row.created_at
	};
}

export interface TracksRepository {
	/** Insert many tracks for a user in a single transaction (used by sync). Returns the inserted rows. */
	insertMany(userId: string, tracks: NewTrack[]): Track[];
	listByUser(userId: string): Track[];
	countByUser(userId: string): number;
	get(id: string): Track | null;
}

export function createTracksRepository(db: DB): TracksRepository {
	const insert = db.prepare(`
		INSERT INTO tracks (
			id, user_id, connection_id, provider_track_id, title, artist, album, genre, year,
			duration_sec, language, cloud_status, identity_hash, play_count, skip_count,
			last_played_at, date_added, first_seen_at, created_at
		) VALUES (
			@id, @userId, @connectionId, @providerTrackId, @title, @artist, @album, @genre, @year,
			@durationSec, @language, @cloudStatus, @identityHash, @playCount, @skipCount,
			@lastPlayedAt, @dateAdded, @firstSeenAt, @createdAt
		)
	`);
	const selectByUser = db.prepare('SELECT * FROM tracks WHERE user_id = ? ORDER BY artist, title');
	const countStmt = db.prepare('SELECT COUNT(*) AS n FROM tracks WHERE user_id = ?');
	const selectOne = db.prepare('SELECT * FROM tracks WHERE id = ?');

	return {
		insertMany(userId, newTracks) {
			const now = Date.now();
			const built: Track[] = newTracks.map((t) => ({
				id: randomUUID(),
				userId,
				connectionId: t.connectionId,
				providerTrackId: t.providerTrackId,
				title: t.title,
				artist: t.artist,
				album: t.album ?? null,
				genre: t.genre ?? null,
				year: t.year ?? null,
				durationSec: t.durationSec ?? null,
				language: t.language ?? null,
				cloudStatus: t.cloudStatus ?? null,
				identityHash: t.identityHash,
				playCount: t.playCount ?? 0,
				skipCount: t.skipCount ?? 0,
				lastPlayedAt: t.lastPlayedAt ?? null,
				dateAdded: t.dateAdded ?? null,
				firstSeenAt: now,
				createdAt: now
			}));
			const insertAll = db.transaction((rows: Track[]) => {
				for (const row of rows) insert.run(row);
			});
			insertAll(built);
			return built;
		},
		listByUser(userId) {
			return (selectByUser.all(userId) as TrackRow[]).map(toTrack);
		},
		countByUser(userId) {
			return (countStmt.get(userId) as { n: number }).n;
		},
		get(id) {
			const row = selectOne.get(id) as TrackRow | undefined;
			return row ? toTrack(row) : null;
		}
	};
}
