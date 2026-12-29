import type { DB } from '../connection';

interface SettingRow {
	key: string;
	value: string;
}

/**
 * Per-user key/value settings. Used for AI configuration (and the stored BYO API key
 * in local mode — see the note in the AI config module). Values are opaque strings;
 * callers JSON-encode structured values.
 */
export interface SettingsRepository {
	get(userId: string, key: string): string | null;
	set(userId: string, key: string, value: string): void;
	remove(userId: string, key: string): void;
	getAll(userId: string): Record<string, string>;
}

export function createSettingsRepository(db: DB): SettingsRepository {
	const upsert = db.prepare(`
		INSERT INTO settings (user_id, key, value) VALUES (?, ?, ?)
		ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value
	`);
	const selectOne = db.prepare('SELECT value FROM settings WHERE user_id = ? AND key = ?');
	const del = db.prepare('DELETE FROM settings WHERE user_id = ? AND key = ?');
	const selectAll = db.prepare('SELECT key, value FROM settings WHERE user_id = ?');

	return {
		get(userId, key) {
			const row = selectOne.get(userId, key) as { value: string } | undefined;
			return row ? row.value : null;
		},
		set(userId, key, value) {
			upsert.run(userId, key, value);
		},
		remove(userId, key) {
			del.run(userId, key);
		},
		getAll(userId) {
			const out: Record<string, string> = {};
			for (const row of selectAll.all(userId) as SettingRow[]) out[row.key] = row.value;
			return out;
		}
	};
}
