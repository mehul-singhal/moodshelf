import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';

export interface SyncRunStats {
	added?: number;
	total?: number;
	error?: string;
}

export interface SyncRun {
	id: string;
	userId: string;
	connectionId: string;
	status: string;
	stats: SyncRunStats | null;
	startedAt: number;
	finishedAt: number | null;
}

interface SyncRunRow {
	id: string;
	user_id: string;
	connection_id: string;
	cursor: string | null;
	status: string;
	stats_json: string | null;
	started_at: number;
	finished_at: number | null;
}

function toSyncRun(row: SyncRunRow): SyncRun {
	return {
		id: row.id,
		userId: row.user_id,
		connectionId: row.connection_id,
		status: row.status,
		stats: row.stats_json ? (JSON.parse(row.stats_json) as SyncRunStats) : null,
		startedAt: row.started_at,
		finishedAt: row.finished_at
	};
}

export interface SyncRunsRepository {
	start(userId: string, connectionId: string): string;
	finish(id: string, status: 'done' | 'error', stats: SyncRunStats): void;
	listByUser(userId: string, limit?: number): SyncRun[];
}

export function createSyncRunsRepository(db: DB): SyncRunsRepository {
	const insert = db.prepare(
		`INSERT INTO sync_runs (id, user_id, connection_id, cursor, status, stats_json, started_at, finished_at)
		 VALUES (@id, @userId, @connectionId, NULL, 'running', NULL, @startedAt, NULL)`
	);
	const finishStmt = db.prepare(
		'UPDATE sync_runs SET status = ?, stats_json = ?, finished_at = ? WHERE id = ?'
	);
	const byUser = db.prepare(
		'SELECT * FROM sync_runs WHERE user_id = ? ORDER BY started_at DESC LIMIT ?'
	);

	return {
		start(userId, connectionId) {
			const id = randomUUID();
			insert.run({ id, userId, connectionId, startedAt: Date.now() });
			return id;
		},
		finish(id, status, stats) {
			finishStmt.run(status, JSON.stringify(stats), Date.now(), id);
		},
		listByUser(userId, limit = 20) {
			return (byUser.all(userId, limit) as SyncRunRow[]).map(toSyncRun);
		}
	};
}
