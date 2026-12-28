import type BetterSqlite3 from 'better-sqlite3';
import { migrations } from './migrations';

type DB = BetterSqlite3.Database;

/**
 * Apply any migrations that haven't run yet, each inside its own transaction.
 * Applied migration ids are recorded in `_migrations` so re-running is a no-op.
 * Returns the ids applied this call (empty when the schema was already current).
 */
export function runMigrations(db: DB): string[] {
	db.exec(
		`CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL);`
	);

	const appliedRows = db.prepare('SELECT id FROM _migrations').all() as { id: string }[];
	const applied = new Set(appliedRows.map((r) => r.id));
	const record = db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)');

	const appliedNow: string[] = [];
	for (const migration of migrations) {
		if (applied.has(migration.id)) continue;
		const apply = db.transaction(() => {
			db.exec(migration.sql);
			record.run(migration.id, Date.now());
		});
		apply();
		appliedNow.push(migration.id);
	}
	return appliedNow;
}
