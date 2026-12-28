import { openDatabase } from './connection';
import { createRepositories } from './repositories';

/**
 * Application-wide database singleton. Opens (and migrates) the SQLite file named
 * by DATABASE_PATH, defaulting to ./data/moodshelf.db for zero-config local setup.
 *
 * `process.env` is read directly (not SvelteKit's $env) so this module also works
 * unchanged in plain-Node contexts such as tests and scripts. Tests, however, open
 * their own ':memory:' database via openDatabase() rather than importing this file.
 */
const DATABASE_PATH = process.env.DATABASE_PATH ?? 'data/moodshelf.db';

export const db = openDatabase(DATABASE_PATH);
export const repositories = createRepositories(db);

export { openDatabase } from './connection';
export { createRepositories } from './repositories';
export type { Repositories } from './repositories';
export type { DB } from './connection';
export * from './schema';
