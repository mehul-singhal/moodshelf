import type { DB } from '../connection';
import { createUsersRepository, type UsersRepository } from './users';
import { createTracksRepository, type TracksRepository } from './tracks';
import { createConnectionsRepository, type ConnectionsRepository } from './connections';
import { createLyricsRepository, type LyricsRepository } from './lyrics';
import { createSignalsRepository, type SignalsRepository } from './signals';
import { createMoodScoresRepository, type MoodScoresRepository } from './moodScores';

/**
 * The repository layer is the single seam between the app and the database.
 * Everything above it speaks in domain types; only these implementations know SQL.
 * Swapping SQLite for Postgres later means re-implementing this layer, nothing else.
 */
export interface Repositories {
	users: UsersRepository;
	connections: ConnectionsRepository;
	tracks: TracksRepository;
	lyrics: LyricsRepository;
	signals: SignalsRepository;
	moodScores: MoodScoresRepository;
}

export function createRepositories(db: DB): Repositories {
	return {
		users: createUsersRepository(db),
		connections: createConnectionsRepository(db),
		tracks: createTracksRepository(db),
		lyrics: createLyricsRepository(db),
		signals: createSignalsRepository(db),
		moodScores: createMoodScoresRepository(db)
	};
}

export type {
	UsersRepository,
	TracksRepository,
	ConnectionsRepository,
	LyricsRepository,
	SignalsRepository,
	MoodScoresRepository
};
