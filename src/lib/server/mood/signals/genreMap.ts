import type { MoodDimension } from '../../../moods';
import type { MoodSignalProvider } from '../types';

/**
 * Genre → mood mapping: a cheap, always-available baseline. One genre can lean
 * toward several moods (e.g. Funk is mostly happy with some energy). Weights are
 * deliberately modest — genre is a weak prior that stronger signals can override.
 */
const GENRE_MOODS: Record<string, Partial<Record<MoodDimension, number>>> = {
	pop: { happy: 0.6 },
	funk: { happy: 0.6, energetic: 0.3 },
	afrobeat: { happy: 0.6, energetic: 0.3 },
	'lo-fi': { chill: 0.7 },
	lofi: { chill: 0.7 },
	downtempo: { chill: 0.7 },
	indie: { chill: 0.4, sad: 0.2 },
	ballad: { sad: 0.6, romantic: 0.2 },
	acoustic: { sad: 0.4, chill: 0.3 },
	'r&b': { romantic: 0.6 },
	rnb: { romantic: 0.6 },
	soul: { romantic: 0.5, happy: 0.2 },
	bollywood: { romantic: 0.5 },
	edm: { energetic: 0.7 },
	'hip-hop': { energetic: 0.6 },
	hiphop: { energetic: 0.6 },
	rock: { energetic: 0.6 },
	bhangra: { energetic: 0.6, happy: 0.3 },
	ambient: { focus: 0.7 },
	classical: { focus: 0.6 },
	piano: { focus: 0.5, chill: 0.2 }
};

export const genreMapSignal: MoodSignalProvider = {
	kind: 'genre_map',
	evaluate({ track }) {
		const genre = track.genre?.toLowerCase().trim();
		if (!genre) return [];
		const map = GENRE_MOODS[genre];
		if (!map) return [];
		return Object.entries(map).map(([dimension, weight]) => ({
			dimension: dimension as MoodDimension,
			weight,
			source: 'genre_map' as const,
			detail: `genre ${track.genre}`
		}));
	}
};
