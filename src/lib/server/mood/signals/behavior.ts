import type { MoodEvidence, MoodSignalProvider } from '../types';

/**
 * Listening behavior → mood. This is deliberately the WEAKEST signal: plays/skips
 * reveal affinity and energy far more than they reveal happy-vs-sad (you replay a
 * banger and a tear-jerker for different reasons). So it casts only small votes —
 * a frequently-played, rarely-skipped track gets a mild energetic/happy nudge — and
 * mostly serves to break ties and firm up confidence rather than to pick a mood.
 */
export const behaviorSignal: MoodSignalProvider = {
	kind: 'behavior',
	evaluate({ track }) {
		const { playCount, skipCount } = track;
		const total = playCount + skipCount;
		if (total < 3) return []; // too little history to say anything

		const keepRate = playCount / total; // how often you let it play vs skip
		if (keepRate < 0.5) return []; // skipped more than played → no mood opinion

		// strength grows with play volume and how rarely it's skipped, capped at 1.
		const strength = Math.min(1, playCount / 30) * (keepRate - 0.5) * 2;
		if (strength <= 0) return [];

		const w = 0.25 * strength;
		const out: MoodEvidence[] = [
			{
				dimension: 'energetic',
				weight: w,
				source: 'behavior',
				detail: `${playCount} plays, rarely skipped`
			}
		];
		if (w * 0.6 > 0) {
			out.push({
				dimension: 'happy',
				weight: w * 0.6,
				source: 'behavior',
				detail: `${playCount} plays`
			});
		}
		return out;
	}
};
