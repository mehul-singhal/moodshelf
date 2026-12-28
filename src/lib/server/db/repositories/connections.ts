import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { Connection, NewConnection, ProviderType } from '../schema';
import type { ProviderCapabilities } from '../../providers/types';

interface ConnectionRow {
	id: string;
	user_id: string;
	provider_type: string;
	display_name: string;
	auth_ref: string | null;
	capabilities_json: string;
	status: string;
	last_sync_at: number | null;
	created_at: number;
}

function toConnection(row: ConnectionRow): Connection {
	return {
		id: row.id,
		userId: row.user_id,
		providerType: row.provider_type as ProviderType,
		displayName: row.display_name,
		authRef: row.auth_ref,
		capabilities: JSON.parse(row.capabilities_json) as ProviderCapabilities,
		status: row.status,
		lastSyncAt: row.last_sync_at,
		createdAt: row.created_at
	};
}

export interface ConnectionsRepository {
	create(userId: string, input: NewConnection): Connection;
	get(id: string): Connection | null;
	listByUser(userId: string): Connection[];
	markSynced(id: string, at?: number): void;
}

export function createConnectionsRepository(db: DB): ConnectionsRepository {
	const insert = db.prepare(`
		INSERT INTO connections (id, user_id, provider_type, display_name, auth_ref, capabilities_json, status, last_sync_at, created_at)
		VALUES (@id, @userId, @providerType, @displayName, @authRef, @capabilitiesJson, @status, @lastSyncAt, @createdAt)
	`);
	const selectOne = db.prepare('SELECT * FROM connections WHERE id = ?');
	const selectByUser = db.prepare(
		'SELECT * FROM connections WHERE user_id = ? ORDER BY created_at'
	);
	const updateSync = db.prepare('UPDATE connections SET last_sync_at = ? WHERE id = ?');

	return {
		create(userId, input) {
			const connection: Connection = {
				id: randomUUID(),
				userId,
				providerType: input.providerType,
				displayName: input.displayName,
				authRef: input.authRef ?? null,
				capabilities: input.capabilities,
				status: input.status ?? 'connected',
				lastSyncAt: null,
				createdAt: Date.now()
			};
			insert.run({
				id: connection.id,
				userId: connection.userId,
				providerType: connection.providerType,
				displayName: connection.displayName,
				authRef: connection.authRef,
				capabilitiesJson: JSON.stringify(connection.capabilities),
				status: connection.status,
				lastSyncAt: connection.lastSyncAt,
				createdAt: connection.createdAt
			});
			return connection;
		},
		get(id) {
			const row = selectOne.get(id) as ConnectionRow | undefined;
			return row ? toConnection(row) : null;
		},
		listByUser(userId) {
			return (selectByUser.all(userId) as ConnectionRow[]).map(toConnection);
		},
		markSynced(id, at = Date.now()) {
			updateSync.run(at, id);
		}
	};
}
