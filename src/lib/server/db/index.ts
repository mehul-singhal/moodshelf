import { openDatabase } from './connection';
import { createRepositories, type Repositories } from './repositories';
import type { DB } from './connection';

/**
 * Application-wide database singleton, created lazily on first use.
 *
 * Lazy matters: opening the SQLite file (and loading the better-sqlite3 native
 * binding) is I/O, and doing it at module-import time runs it during the build/
 * prerender pass too, where the native binding isn't loadable. Deferring to the
 * first request keeps import side-effect-free and the production build clean.
 *
 * `process.env` is read directly (not SvelteKit's $env) so this also works in
 * plain-Node contexts such as scripts. Tests open their own ':memory:' database
 * via openDatabase() rather than importing this file.
 */
const DATABASE_PATH = process.env.DATABASE_PATH ?? 'data/moodshelf.db';

let _db: DB | null = null;
let _repositories: Repositories | null = null;

export function getDb(): DB {
	if (!_db) _db = openDatabase(DATABASE_PATH);
	return _db;
}

export function getRepositories(): Repositories {
	if (!_repositories) _repositories = createRepositories(getDb());
	return _repositories;
}

export { openDatabase } from './connection';
export { createRepositories } from './repositories';
export type { Repositories } from './repositories';
export type { DB } from './connection';
export * from './schema';
