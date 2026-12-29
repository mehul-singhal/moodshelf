import type { MoodDimension } from '../../../moods';
import type { MoodSignalProvider } from '../types';

/**
 * Genre → mood mapping: the always-available baseline, and (until lyrics/crowd-tag
 * enrichment lands) the main signal for a freshly-synced real library. Weights are
 * normalized so an UNAMBIGUOUS genre (one dominant mood) is confident enough to sort on
 * its own, while a genre that genuinely spans moods stays ambiguous and lands in Review.
 *
 * A song's genre is matched exactly first, then by alias/substring (so "Alternative Rock"
 * finds "rock", "Contemporary R&B" finds "r&b", "Indie Pop" merges "indie" + "pop").
 */
const GENRE_MOODS: Record<string, Partial<Record<MoodDimension, number>>> = {
	// Upbeat / happy
	pop: { happy: 0.9, energetic: 0.1 },
	funk: { happy: 0.6, energetic: 0.4 },
	disco: { happy: 0.6, energetic: 0.4 },
	afrobeat: { happy: 0.6, energetic: 0.4 },
	afrobeats: { happy: 0.6, energetic: 0.4 },
	gospel: { happy: 0.8 },
	'k-pop': { happy: 0.6, energetic: 0.4 },
	kpop: { happy: 0.6, energetic: 0.4 },
	bhangra: { energetic: 0.6, happy: 0.4 },
	reggae: { chill: 0.6, happy: 0.4 },
	ska: { happy: 0.7, energetic: 0.3 },

	// Chill
	'lo-fi': { chill: 1 },
	lofi: { chill: 1 },
	downtempo: { chill: 1 },
	'trip-hop': { chill: 0.8, focus: 0.2 },
	chillout: { chill: 1 },
	'bossa nova': { chill: 0.7, romantic: 0.3 },
	folk: { chill: 0.5, sad: 0.5 },
	indie: { chill: 0.6, sad: 0.4 },
	acoustic: { chill: 0.5, sad: 0.5 },
	'singer/songwriter': { chill: 0.5, sad: 0.5 },

	// Sad / melancholy
	ballad: { sad: 0.7, romantic: 0.3 },
	blues: { sad: 0.8 },
	emo: { sad: 0.8 },
	'ghazal': { sad: 0.5, romantic: 0.5 },

	// Romantic
	'r&b': { romantic: 0.9 },
	rnb: { romantic: 0.9 },
	soul: { romantic: 0.6, happy: 0.4 },
	bollywood: { romantic: 0.6, happy: 0.4 },
	sufi: { romantic: 0.6, focus: 0.4 },
	jazz: { chill: 0.5, focus: 0.5 },

	// Energetic
	edm: { energetic: 1 },
	electronic: { energetic: 0.7, focus: 0.3 },
	house: { energetic: 1 },
	techno: { energetic: 1 },
	trance: { energetic: 0.8, focus: 0.2 },
	dubstep: { energetic: 1 },
	'drum & bass': { energetic: 1 },
	'hip-hop': { energetic: 0.7, happy: 0.3 },
	hiphop: { energetic: 0.7, happy: 0.3 },
	rap: { energetic: 0.7, happy: 0.3 },
	rock: { energetic: 0.8, happy: 0.2 },
	metal: { energetic: 1 },
	punk: { energetic: 1 },
	'reggaeton': { energetic: 0.6, happy: 0.4 },
	latin: { energetic: 0.5, happy: 0.5 },
	dance: { energetic: 0.7, happy: 0.3 },

	// Focus
	ambient: { focus: 1 },
	classical: { focus: 0.7, chill: 0.3 },
	piano: { focus: 0.6, chill: 0.4 },
	instrumental: { focus: 0.7, chill: 0.3 },
	soundtrack: { focus: 0.7, chill: 0.3 },
	score: { focus: 0.8 },
	'new age': { focus: 0.6, chill: 0.4 }
};

const KEYS = Object.keys(GENRE_MOODS);

/** Collapse a free-text genre to the moods it implies via exact + alias/substring match. */
function moodsForGenre(raw: string): Partial<Record<MoodDimension, number>> | null {
	const genre = raw.toLowerCase().trim();
	if (!genre) return null;
	if (GENRE_MOODS[genre]) return GENRE_MOODS[genre];

	// Merge every known key that appears as a word/substring of the genre (e.g. "indie pop").
	const merged: Partial<Record<MoodDimension, number>> = {};
	let hits = 0;
	for (const key of KEYS) {
		if (genre.includes(key)) {
			hits++;
			for (const [dim, w] of Object.entries(GENRE_MOODS[key]) as [MoodDimension, number][]) {
				merged[dim] = Math.max(merged[dim] ?? 0, w);
			}
		}
	}
	if (hits === 0) return null;

	// Re-normalize the merged weights so total mass stays ~1 (keeps confidence calibrated).
	const total = Object.values(merged).reduce((s, w) => s + (w ?? 0), 0);
	if (total > 0) {
		for (const dim of Object.keys(merged) as MoodDimension[]) merged[dim] = (merged[dim] ?? 0) / total;
	}
	return merged;
}

export const genreMapSignal: MoodSignalProvider = {
	kind: 'genre_map',
	evaluate({ track }) {
		if (!track.genre) return [];
		const map = moodsForGenre(track.genre);
		if (!map) return [];
		return Object.entries(map).map(([dimension, weight]) => ({
			dimension: dimension as MoodDimension,
			weight,
			source: 'genre_map' as const,
			detail: `genre ${track.genre}`
		}));
	}
};
