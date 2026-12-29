import type { MoodDimension } from '../../../moods';
import type { MoodEvidence, MoodSignalProvider } from '../types';

/**
 * Lyrics → mood by a small keyword lexicon. This is the NON-AI path: it's always
 * available (no model, no network) but naive — it counts mood words and can be
 * fooled by irony (an upbeat-sounding breakup song reads "sad"). Milestone 3 adds
 * an AI reader as a second, stronger lyrics signal; this one stays as the fallback.
 */
const LYRIC_WORDS: Record<MoodDimension, string[]> = {
	happy: ['dance', 'dancing', 'light', 'bright', 'sunny', 'smile', 'golden', 'morning', 'sun'],
	playful: ['fun', 'play', 'crazy', 'silly', 'groove', 'wiggle', 'giggle', 'tease'],
	confident: ['boss', 'win', 'king', 'queen', 'power', 'crown', 'money', 'flex', 'best', 'top'],
	energetic: ['run', 'drum', 'drop', 'fast', 'lace', 'sprint', 'adrenaline', 'move'],
	romantic: ['love', 'your name', 'hand', 'kiss', 'heart', 'monsoon', 'closer', 'teacup'],
	chill: ['slow', 'quiet', 'evening', 'steam', 'calm', 'warm', 'drift', 'soft', 'still'],
	dreamy: ['dream', 'float', 'cloud', 'sky', 'stars', 'haze', 'fade', 'weightless'],
	focus: [],
	nostalgic: ['remember', 'memory', 'yesterday', 'used to', 'back then', 'childhood', 'those days'],
	sad: ['rain', 'empty', 'grey', 'gray', 'alone', 'umbrella', 'forget', 'tears', 'cry', 'platform'],
	dark: ['dark', 'shadow', 'cold', 'devil', 'blood', 'hell', 'demons', 'black', 'fear', 'ghost'],
	angry: ['hate', 'rage', 'fight', 'scream', 'burn', 'war', 'break', 'enemy', 'blood', 'fire']
};

export const lyricsSignal: MoodSignalProvider = {
	kind: 'lyrics',
	evaluate({ lyrics, instrumental }) {
		if (instrumental || !lyrics) return [];
		const text = lyrics.toLowerCase();
		const out: MoodEvidence[] = [];
		for (const [dimension, words] of Object.entries(LYRIC_WORDS) as [MoodDimension, string[]][]) {
			const matched: string[] = [];
			for (const w of words) if (text.includes(w)) matched.push(w);
			if (matched.length > 0) {
				out.push({
					dimension,
					weight: Math.min(1, 0.3 * matched.length),
					source: 'lyrics',
					detail: `lyrics mention ${matched.slice(0, 2).join(', ')}`
				});
			}
		}
		return out;
	}
};
