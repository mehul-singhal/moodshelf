import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { NewPlaylist, Playlist, PlaylistStatus } from '../schema';

interface PlaylistRow {
	id: string;
	user_id: string;
	name: string;
	category_expr_json: string | null;
	connection_id: string | null;
	provider_playlist_id: string | null;
	created_by_app: number;
	linked_existing: number;
	min_size: number;
	status: string;
	created_at: number;
}

function toPlaylist(row: PlaylistRow): Playlist {
	return {
		id: row.id,
		userId: row.user_id,
		name: row.name,
		categoryExpr: row.category_expr_json,
		connectionId: row.connection_id,
		providerPlaylistId: row.provider_playlist_id,
		createdByApp: row.created_by_app === 1,
		linkedExisting: row.linked_existing === 1,
		minSize: row.min_size,
		status: row.status as PlaylistStatus,
		createdAt: row.created_at
	};
}

export interface PlaylistsRepository {
	listByUser(userId: string): Playlist[];
	get(id: string): Playlist | null;
	create(userId: string, input: NewPlaylist): Playlist;
	/** Find the app-made playlist for a category, creating it once if missing. Idempotent. */
	ensureForCategory(userId: string, categoryId: string, name: string, minSize: number): Playlist;
	setStatus(id: string, status: PlaylistStatus): void;
	rename(id: string, name: string): void;
}

export function createPlaylistsRepository(db: DB): PlaylistsRepository {
	const insert = db.prepare(
		`INSERT INTO playlists (id, user_id, name, category_expr_json, connection_id, provider_playlist_id,
			created_by_app, linked_existing, min_size, status, created_at)
		 VALUES (@id, @userId, @name, @categoryExpr, @connectionId, @providerPlaylistId,
			@createdByApp, @linkedExisting, @minSize, @status, @createdAt)`
	);
	const byUser = db.prepare('SELECT * FROM playlists WHERE user_id = ? ORDER BY created_at');
	const byId = db.prepare('SELECT * FROM playlists WHERE id = ?');
	const byCategory = db.prepare(
		'SELECT * FROM playlists WHERE user_id = ? AND category_expr_json = ? AND created_by_app = 1'
	);
	const updateStatus = db.prepare('UPDATE playlists SET status = ? WHERE id = ?');
	const updateName = db.prepare('UPDATE playlists SET name = ? WHERE id = ?');

	function create(userId: string, input: NewPlaylist): Playlist {
		const row = {
			id: randomUUID(),
			userId,
			name: input.name,
			categoryExpr: input.categoryExpr ?? null,
			connectionId: input.connectionId ?? null,
			providerPlaylistId: input.providerPlaylistId ?? null,
			createdByApp: input.createdByApp === false ? 0 : 1,
			linkedExisting: input.linkedExisting ? 1 : 0,
			minSize: input.minSize ?? 1,
			status: input.status ?? 'draft',
			createdAt: Date.now()
		};
		insert.run(row);
		return get(row.id)!;
	}

	function get(id: string): Playlist | null {
		const row = byId.get(id) as PlaylistRow | undefined;
		return row ? toPlaylist(row) : null;
	}

	return {
		listByUser(userId) {
			return (byUser.all(userId) as PlaylistRow[]).map(toPlaylist);
		},
		get,
		create,
		ensureForCategory(userId, categoryId, name, minSize) {
			const existing = byCategory.get(userId, categoryId) as PlaylistRow | undefined;
			if (existing) return toPlaylist(existing);
			return create(userId, { name, categoryExpr: categoryId, minSize });
		},
		setStatus(id, status) {
			updateStatus.run(status, id);
		},
		rename(id, name) {
			updateName.run(name, id);
		}
	};
}
