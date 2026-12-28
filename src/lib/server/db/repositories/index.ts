import type { DB } from '../connection';
import { createUsersRepository, type UsersRepository } from './users';
import { createTracksRepository, type TracksRepository } from './tracks';

/**
 * The repository layer is the single seam between the app and the database.
 * Everything above it speaks in domain types; only these implementations know SQL.
 * Swapping SQLite for Postgres later means re-implementing this layer, nothing else.
 */
export interface Repositories {
	users: UsersRepository;
	tracks: TracksRepository;
}

export function createRepositories(db: DB): Repositories {
	return {
		users: createUsersRepository(db),
		tracks: createTracksRepository(db)
	};
}

export type { UsersRepository, TracksRepository };
