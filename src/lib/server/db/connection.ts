import Database from 'better-sqlite3';
import type BetterSqlite3 from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { runMigrations } from './migrate';

export type DB = BetterSqlite3.Database;

/**
 * Open a SQLite database, apply pragmas, and bring the schema up to date.
 * Pass ':memory:' for an ephemeral database (used by tests).
 */
export function openDatabase(path: string): DB {
	if (path !== ':memory:') {
		mkdirSync(dirname(path), { recursive: true });
	}
	const db = new Database(path);
	db.pragma('journal_mode = WAL');
	db.pragma('foreign_keys = ON');
	runMigrations(db);
	return db;
}
