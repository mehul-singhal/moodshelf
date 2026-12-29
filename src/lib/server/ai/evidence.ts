import type { MoodDimension } from '../../moods';
import type { MoodEvidence, MoodSignalContext } from '../mood/types';
import type { AiModel } from './types';

/** AI reading the actual lyrics is a strong signal — weighted above the keyword
 *  lexicon and crowd tags, but still just one voice the fusion can be overruled by. */
const AI_WEIGHT = 1.2;

/**
 * Turn an AI model's lyric reading into mood evidence. Degrades safely: instrumentals
 * and missing lyrics yield nothing, and any model/parse failure returns [] so analysis
 * falls back to the other signals rather than breaking.
 */
export async function aiMoodEvidence(
	model: AiModel,
	ctx: MoodSignalContext
): Promise<MoodEvidence[]> {
	if (ctx.instrumental || !ctx.lyrics) return [];

	try {
		const result = await model.analyzeLyrics({
			title: ctx.track.title,
			artist: ctx.track.artist,
			lyrics: ctx.lyrics
		});
		const detail = result.reason ? `AI: ${result.reason}` : 'AI read the lyrics';
		const out: MoodEvidence[] = [];
		for (const [dimension, score] of Object.entries(result.scores) as [MoodDimension, number][]) {
			if (score > 0) {
				out.push({ dimension, weight: Math.min(1, score) * AI_WEIGHT, source: 'ai', detail });
			}
		}
		return out;
	} catch {
		return [];
	}
}
