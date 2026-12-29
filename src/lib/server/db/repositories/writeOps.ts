import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { NewWriteOp, WriteOp, WriteOpStatus, WriteOpType } from '../schema';

interface WriteOpRow {
	id: string;
	user_id: string;
	run_id: string | null;
	connection_id: string | null;
	op_type: string;
	target: string | null;
	payload_hash: string | null;
	status: string;
	error: string | null;
	created_at: number;
}

function toWriteOp(row: WriteOpRow): WriteOp {
	return {
		id: row.id,
		userId: row.user_id,
		runId: row.run_id,
		connectionId: row.connection_id,
		opType: row.op_type as WriteOpType,
		target: row.target,
		payloadHash: row.payload_hash,
		status: row.status as WriteOpStatus,
		error: row.error,
		createdAt: row.created_at
	};
}

export interface WriteOpsRepository {
	/** Record an outbound write. Append-only — the audit trail is never mutated. */
	log(userId: string, input: NewWriteOp): WriteOp;
	listByUser(userId: string, limit?: number): WriteOp[];
}

export function createWriteOpsRepository(db: DB): WriteOpsRepository {
	const insert = db.prepare(
		`INSERT INTO write_ops (id, user_id, run_id, connection_id, op_type, target, payload_hash, status, error, created_at)
		 VALUES (@id, @userId, @runId, @connectionId, @opType, @target, @payloadHash, @status, @error, @createdAt)`
	);
	const byUser = db.prepare(
		'SELECT * FROM write_ops WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
	);
	const byId = db.prepare('SELECT * FROM write_ops WHERE id = ?');

	return {
		log(userId, input) {
			const row = {
				id: randomUUID(),
				userId,
				runId: input.runId ?? null,
				connectionId: input.connectionId ?? null,
				opType: input.opType,
				target: input.target ?? null,
				payloadHash: input.payloadHash ?? null,
				status: input.status,
				error: input.error ?? null,
				createdAt: Date.now()
			};
			insert.run(row);
			return toWriteOp(byId.get(row.id) as WriteOpRow);
		},
		listByUser(userId, limit = 50) {
			return (byUser.all(userId, limit) as WriteOpRow[]).map(toWriteOp);
		}
	};
}
