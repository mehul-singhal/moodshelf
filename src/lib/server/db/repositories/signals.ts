import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { NewSignal, Signal, SignalKind } from '../schema';

interface SignalRow {
	id: string;
	user_id: string;
	track_id: string;
	kind: string;
	payload_json: string;
	fetched_at: number;
}

function toSignal(row: SignalRow): Signal {
	return {
		id: row.id,
		userId: row.user_id,
		trackId: row.track_id,
		kind: row.kind as SignalKind,
		payload: JSON.parse(row.payload_json) as unknown,
		fetchedAt: row.fetched_at
	};
}

export interface SignalsRepository {
	/** Store one piece of mood evidence per (track, kind). Replaces an existing entry. */
	upsert(userId: string, input: NewSignal): void;
	listByTrack(trackId: string): Signal[];
}

export function createSignalsRepository(db: DB): SignalsRepository {
	const upsertStmt = db.prepare(`
		INSERT INTO signals (id, user_id, track_id, kind, payload_json, fetched_at)
		VALUES (@id, @userId, @trackId, @kind, @payloadJson, @fetchedAt)
		ON CONFLICT(track_id, kind) DO UPDATE SET
			payload_json = excluded.payload_json,
			fetched_at = excluded.fetched_at
	`);
	const selectByTrack = db.prepare('SELECT * FROM signals WHERE track_id = ?');

	return {
		upsert(userId, input) {
			upsertStmt.run({
				id: randomUUID(),
				userId,
				trackId: input.trackId,
				kind: input.kind,
				payloadJson: JSON.stringify(input.payload),
				fetchedAt: Date.now()
			});
		},
		listByTrack(trackId) {
			return (selectByTrack.all(trackId) as SignalRow[]).map(toSignal);
		}
	};
}
