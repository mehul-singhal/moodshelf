import type { DB } from '../connection';

/** Per-track valence/energy — the two taxonomy axes, estimated by the AI. Either may be
 *  null when no model ran (lyrics/genre alone don't give reliable valence/energy). */
export interface TrackMetrics {
	valence: number | null;
	energy: number | null;
}

interface TrackMetricsRow {
	track_id: string;
	valence: number | null;
	energy: number | null;
}

export interface TrackMetricsRepository {
	set(userId: string, trackId: string, m: TrackMetrics): void;
	get(trackId: string): TrackMetrics | null;
	/** trackId → metrics, for the rule engine to slice the whole library at once. */
	mapByUser(userId: string): Map<string, TrackMetrics>;
}

export function createTrackMetricsRepository(db: DB): TrackMetricsRepository {
	const upsert = db.prepare(
		`INSERT INTO track_metrics (user_id, track_id, valence, energy, updated_at)
		 VALUES (@userId, @trackId, @valence, @energy, @updatedAt)
		 ON CONFLICT(user_id, track_id) DO UPDATE SET
			valence = excluded.valence,
			energy = excluded.energy,
			updated_at = excluded.updated_at`
	);
	const selectOne = db.prepare(
		'SELECT track_id, valence, energy FROM track_metrics WHERE track_id = ?'
	);
	const selectByUser = db.prepare(
		'SELECT track_id, valence, energy FROM track_metrics WHERE user_id = ?'
	);

	return {
		set(userId, trackId, m) {
			upsert.run({
				userId,
				trackId,
				valence: m.valence ?? null,
				energy: m.energy ?? null,
				updatedAt: Date.now()
			});
		},
		get(trackId) {
			const row = selectOne.get(trackId) as TrackMetricsRow | undefined;
			return row ? { valence: row.valence, energy: row.energy } : null;
		},
		mapByUser(userId) {
			const map = new Map<string, TrackMetrics>();
			for (const row of selectByUser.all(userId) as TrackMetricsRow[]) {
				map.set(row.track_id, { valence: row.valence, energy: row.energy });
			}
			return map;
		}
	};
}
