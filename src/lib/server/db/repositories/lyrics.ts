import type { DB } from '../connection';
import type { LyricsEntry, NewLyrics } from '../schema';

interface LyricsRow {
	identity_hash: string;
	source: string;
	plain_text: string | null;
	has_synced: number;
	instrumental: number;
	status: string;
	fetched_at: number;
}

function toLyrics(row: LyricsRow): LyricsEntry {
	return {
		identityHash: row.identity_hash,
		source: row.source,
		plainText: row.plain_text,
		hasSynced: row.has_synced === 1,
		instrumental: row.instrumental === 1,
		status: row.status as LyricsEntry['status'],
		fetchedAt: row.fetched_at
	};
}

export interface LyricsRepository {
	/** Cache a lyrics result by track identity. Replaces any existing entry. */
	upsert(input: NewLyrics): void;
	get(identityHash: string): LyricsEntry | null;
}

export function createLyricsRepository(db: DB): LyricsRepository {
	const upsertStmt = db.prepare(`
		INSERT INTO lyrics (identity_hash, source, plain_text, has_synced, instrumental, status, fetched_at)
		VALUES (@identityHash, @source, @plainText, @hasSynced, @instrumental, @status, @fetchedAt)
		ON CONFLICT(identity_hash) DO UPDATE SET
			source = excluded.source,
			plain_text = excluded.plain_text,
			has_synced = excluded.has_synced,
			instrumental = excluded.instrumental,
			status = excluded.status,
			fetched_at = excluded.fetched_at
	`);
	const selectOne = db.prepare('SELECT * FROM lyrics WHERE identity_hash = ?');

	return {
		upsert(input) {
			upsertStmt.run({
				identityHash: input.identityHash,
				source: input.source,
				plainText: input.plainText ?? null,
				hasSynced: input.hasSynced ? 1 : 0,
				instrumental: input.instrumental ? 1 : 0,
				status: input.status,
				fetchedAt: Date.now()
			});
		},
		get(identityHash) {
			const row = selectOne.get(identityHash) as LyricsRow | undefined;
			return row ? toLyrics(row) : null;
		}
	};
}
