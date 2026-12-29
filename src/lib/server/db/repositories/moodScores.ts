import { randomUUID } from 'node:crypto';
import type { DB } from '../connection';
import type { MoodDimension, MoodScore, NewMoodScore } from '../schema';

interface MoodScoreRow {
	id: string;
	user_id: string;
	track_id: string;
	dimension: string;
	score: number;
	confidence: number;
	rationale: string | null;
	contributing_signals_json: string | null;
	model: string | null;
	created_at: number;
}

function toMoodScore(row: MoodScoreRow): MoodScore {
	return {
		id: row.id,
		userId: row.user_id,
		trackId: row.track_id,
		dimension: row.dimension as MoodDimension,
		score: row.score,
		confidence: row.confidence,
		rationale: row.rationale,
		contributingSignals: row.contributing_signals_json
			? (JSON.parse(row.contributing_signals_json) as unknown)
			: null,
		model: row.model,
		createdAt: row.created_at
	};
}

export interface MoodScoresRepository {
	/** Replace a track's scores across dimensions in one transaction (re-analysis is idempotent). */
	setForTrack(userId: string, trackId: string, scores: NewMoodScore[]): void;
	listByTrack(trackId: string): MoodScore[];
	listByUser(userId: string): MoodScore[];
}

export function createMoodScoresRepository(db: DB): MoodScoresRepository {
	const upsert = db.prepare(`
		INSERT INTO mood_scores (
			id, user_id, track_id, dimension, score, confidence, rationale,
			contributing_signals_json, model, created_at
		) VALUES (
			@id, @userId, @trackId, @dimension, @score, @confidence, @rationale,
			@contributingSignalsJson, @model, @createdAt
		)
		ON CONFLICT(track_id, dimension) DO UPDATE SET
			score = excluded.score,
			confidence = excluded.confidence,
			rationale = excluded.rationale,
			contributing_signals_json = excluded.contributing_signals_json,
			model = excluded.model,
			created_at = excluded.created_at
	`);
	const selectByTrack = db.prepare('SELECT * FROM mood_scores WHERE track_id = ?');
	const selectByUser = db.prepare('SELECT * FROM mood_scores WHERE user_id = ?');

	return {
		setForTrack(userId, trackId, scores) {
			const now = Date.now();
			const run = db.transaction((rows: NewMoodScore[]) => {
				for (const s of rows) {
					upsert.run({
						id: randomUUID(),
						userId,
						trackId,
						dimension: s.dimension,
						score: s.score,
						confidence: s.confidence,
						rationale: s.rationale ?? null,
						contributingSignalsJson:
							s.contributingSignals != null ? JSON.stringify(s.contributingSignals) : null,
						model: s.model ?? null,
						createdAt: now
					});
				}
			});
			run(scores);
		},
		listByTrack(trackId) {
			return (selectByTrack.all(trackId) as MoodScoreRow[]).map(toMoodScore);
		},
		listByUser(userId) {
			return (selectByUser.all(userId) as MoodScoreRow[]).map(toMoodScore);
		}
	};
}
