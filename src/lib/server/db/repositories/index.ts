import type { DB } from '../connection';
import { createUsersRepository, type UsersRepository } from './users';
import { createTracksRepository, type TracksRepository } from './tracks';
import { createConnectionsRepository, type ConnectionsRepository } from './connections';
import { createLyricsRepository, type LyricsRepository } from './lyrics';
import { createSignalsRepository, type SignalsRepository } from './signals';
import { createMoodScoresRepository, type MoodScoresRepository } from './moodScores';
import { createCategoriesRepository, type CategoriesRepository } from './categories';
import { createRulesRepository, type RulesRepository } from './rules';
import { createAssignmentsRepository, type AssignmentsRepository } from './assignments';
import { createPlaylistsRepository, type PlaylistsRepository } from './playlists';
import { createPlaylistTracksRepository, type PlaylistTracksRepository } from './playlistTracks';
import { createWriteOpsRepository, type WriteOpsRepository } from './writeOps';
import { createSyncRunsRepository, type SyncRunsRepository } from './syncRuns';
import { createAnalyzeRunsRepository, type AnalyzeRunsRepository } from './analyzeRuns';
import { createTrackMetricsRepository, type TrackMetricsRepository } from './trackMetrics';
import { createSettingsRepository, type SettingsRepository } from './settings';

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
	categories: CategoriesRepository;
	rules: RulesRepository;
	assignments: AssignmentsRepository;
	playlists: PlaylistsRepository;
	playlistTracks: PlaylistTracksRepository;
	writeOps: WriteOpsRepository;
	syncRuns: SyncRunsRepository;
	analyzeRuns: AnalyzeRunsRepository;
	trackMetrics: TrackMetricsRepository;
	settings: SettingsRepository;
}

export function createRepositories(db: DB): Repositories {
	return {
		users: createUsersRepository(db),
		connections: createConnectionsRepository(db),
		tracks: createTracksRepository(db),
		lyrics: createLyricsRepository(db),
		signals: createSignalsRepository(db),
		moodScores: createMoodScoresRepository(db),
		categories: createCategoriesRepository(db),
		rules: createRulesRepository(db),
		assignments: createAssignmentsRepository(db),
		playlists: createPlaylistsRepository(db),
		playlistTracks: createPlaylistTracksRepository(db),
		writeOps: createWriteOpsRepository(db),
		syncRuns: createSyncRunsRepository(db),
		analyzeRuns: createAnalyzeRunsRepository(db),
		trackMetrics: createTrackMetricsRepository(db),
		settings: createSettingsRepository(db)
	};
}

export type {
	UsersRepository,
	TracksRepository,
	ConnectionsRepository,
	LyricsRepository,
	SignalsRepository,
	MoodScoresRepository,
	CategoriesRepository,
	RulesRepository,
	AssignmentsRepository,
	PlaylistsRepository,
	PlaylistTracksRepository,
	WriteOpsRepository,
	SyncRunsRepository,
	AnalyzeRunsRepository,
	TrackMetricsRepository,
	SettingsRepository
};
