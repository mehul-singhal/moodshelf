import type { MoodDimension } from '../../moods';
import type { MoodEvidence, MoodSignalContext } from '../mood/types';
import type { AiModel } from './types';

/** AI reading the actual lyrics is a strong signal — weighted above the keyword
 *  lexicon and crowd tags, but still just one voice the fusion can be overruled by. */
const AI_WEIGHT = 1.2;

export interface AiReading {
	evidence: MoodEvidence[];
	valence: number | null;
	energy: number | null;
}

/**
 * Turn an AI model's lyric reading into mood evidence plus the two overall axes
 * (valence/energy). Degrades safely: instrumentals and missing lyrics yield nothing, and
 * any model/parse failure returns empty evidence with null axes so analysis falls back to
 * the other signals rather than breaking.
 */
export async function aiMoodReading(model: AiModel, ctx: MoodSignalContext): Promise<AiReading> {
	if (ctx.instrumental || !ctx.lyrics) return { evidence: [], valence: null, energy: null };

	try {
		const result = await model.analyzeLyrics({
			title: ctx.track.title,
			artist: ctx.track.artist,
			lyrics: ctx.lyrics
		});
		const detail = result.reason ? `AI: ${result.reason}` : 'AI read the lyrics';
		const evidence: MoodEvidence[] = [];
		for (const [dimension, score] of Object.entries(result.scores) as [MoodDimension, number][]) {
			if (score > 0) {
				evidence.push({ dimension, weight: Math.min(1, score) * AI_WEIGHT, source: 'ai', detail });
			}
		}
		return { evidence, valence: result.valence ?? null, energy: result.energy ?? null };
	} catch {
		return { evidence: [], valence: null, energy: null };
	}
}
