import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { Assignment, AssignmentSource, AssignmentStatus, NewAssignment } from '../schema';

interface AssignmentRow {
	id: string;
	user_id: string;
	track_id: string;
	category_id: string;
	source: string;
	confidence: number | null;
	reason: string | null;
	status: string;
	created_at: number;
}

function toAssignment(row: AssignmentRow): Assignment {
	return {
		id: row.id,
		userId: row.user_id,
		trackId: row.track_id,
		categoryId: row.category_id,
		source: row.source as AssignmentSource,
		confidence: row.confidence,
		reason: row.reason,
		status: row.status as AssignmentStatus,
		createdAt: row.created_at
	};
}

export interface AssignmentsRepository {
	/** Insert or update the (track, category) assignment. */
	upsert(userId: string, input: NewAssignment): void;
	listByTrack(trackId: string): Assignment[];
	listByUser(userId: string): Assignment[];
	listByCategory(categoryId: string): Assignment[];
	/** Confirm or reject (the human override from Review). */
	setStatus(id: string, status: AssignmentStatus): void;
	remove(trackId: string, categoryId: string): void;
	/** Delete all non-manual assignments for a user, so re-analysis is a clean rebuild
	 *  that never clobbers the user's own manual choices. */
	clearGenerated(userId: string): void;
	/** Same, but for a single track — used by scoped re-analysis so re-scoring one song
	 *  doesn't leave it on a shelf its mood no longer matches. */
	clearGeneratedForTrack(trackId: string): void;
}

export function createAssignmentsRepository(db: DB): AssignmentsRepository {
	const upsertStmt = db.prepare(
		`INSERT INTO assignments (id, user_id, track_id, category_id, source, confidence, reason, status, created_at)
		 VALUES (@id, @userId, @trackId, @categoryId, @source, @confidence, @reason, @status, @createdAt)
		 ON CONFLICT(track_id, category_id) DO UPDATE SET
			source = excluded.source,
			confidence = excluded.confidence,
			reason = excluded.reason,
			status = excluded.status`
	);
	const selectByTrack = db.prepare('SELECT * FROM assignments WHERE track_id = ?');
	const selectByUser = db.prepare('SELECT * FROM assignments WHERE user_id = ?');
	const selectByCategory = db.prepare('SELECT * FROM assignments WHERE category_id = ?');
	const updateStatus = db.prepare('UPDATE assignments SET status = ? WHERE id = ?');
	const del = db.prepare('DELETE FROM assignments WHERE track_id = ? AND category_id = ?');
	const delGenerated = db.prepare(
		`DELETE FROM assignments WHERE user_id = ? AND source != 'manual'`
	);
	const delGeneratedTrack = db.prepare(
		`DELETE FROM assignments WHERE track_id = ? AND source != 'manual'`
	);

	return {
		upsert(userId, input) {
			upsertStmt.run({
				id: randomUUID(),
				userId,
				trackId: input.trackId,
				categoryId: input.categoryId,
				source: input.source,
				confidence: input.confidence ?? null,
				reason: input.reason ?? null,
				status: input.status ?? 'suggested',
				createdAt: Date.now()
			});
		},
		listByTrack(trackId) {
			return (selectByTrack.all(trackId) as AssignmentRow[]).map(toAssignment);
		},
		listByUser(userId) {
			return (selectByUser.all(userId) as AssignmentRow[]).map(toAssignment);
		},
		listByCategory(categoryId) {
			return (selectByCategory.all(categoryId) as AssignmentRow[]).map(toAssignment);
		},
		setStatus(id, status) {
			updateStatus.run(status, id);
		},
		remove(trackId, categoryId) {
			del.run(trackId, categoryId);
		},
		clearGenerated(userId) {
			delGenerated.run(userId);
		},
		clearGeneratedForTrack(trackId) {
			delGeneratedTrack.run(trackId);
		}
	};
}
