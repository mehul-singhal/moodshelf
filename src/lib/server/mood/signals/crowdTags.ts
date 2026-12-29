import type { MoodDimension } from '../../../moods';
import type { MoodEvidence, MoodSignalProvider } from '../types';

/**
 * Crowd tags → mood. These come from how thousands of real listeners labeled a
 * song (Last.fm in the real adapter; invented for the demo), so they're one of the
 * strongest signals we have — each matched tag adds a solid chunk of weight.
 */
const TAG_MOODS: Record<string, MoodDimension> = {
	'feel-good': 'happy',
	upbeat: 'happy',
	sunny: 'happy',
	dance: 'happy',
	chill: 'chill',
	mellow: 'chill',
	'late-night': 'chill',
	study: 'chill',
	melancholy: 'sad',
	heartbreak: 'sad',
	rainy: 'sad',
	emotional: 'sad',
	romantic: 'romantic',
	love: 'romantic',
	'slow-dance': 'romantic',
	wedding: 'romantic',
	workout: 'energetic',
	hype: 'energetic',
	gym: 'energetic',
	party: 'energetic',
	focus: 'focus',
	'deep-work': 'focus',
	calm: 'focus',
	instrumental: 'focus'
};

export const crowdTagsSignal: MoodSignalProvider = {
	kind: 'crowd_tags',
	evaluate({ tags }) {
		const matched = new Map<MoodDimension, string[]>();
		for (const raw of tags) {
			const dim = TAG_MOODS[raw.toLowerCase().trim()];
			if (!dim) continue;
			const list = matched.get(dim) ?? [];
			list.push(raw);
			matched.set(dim, list);
		}
		const out: MoodEvidence[] = [];
		for (const [dimension, list] of matched) {
			out.push({
				dimension,
				weight: Math.min(1, 0.45 * list.length),
				source: 'crowd_tags',
				detail: `tagged ${list.slice(0, 2).join(', ')}`
			});
		}
		return out;
	}
};
