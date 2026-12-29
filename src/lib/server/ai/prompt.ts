import { MOODS, type MoodDimension } from '../../moods';
import type { AiLyricsInput, AiMoodResult } from './types';

const DIMS = MOODS.map((m) => m.key);

/**
 * The instruction we give any model: read the lyrics, rate each mood 0..1, and return
 * strict JSON. Kept provider-agnostic and deterministic (no few-shot fluff) so the
 * same prompt works for a 1B local model and a frontier cloud model.
 */
export function buildMoodPrompt(input: AiLyricsInput): string {
	const dims = DIMS.join(', ');
	return [
		'You classify the MOOD of a song from its lyrics.',
		`Rate how strongly the song expresses each of these moods on a scale of 0 to 1: ${dims}.`,
		'0 means the mood is absent, 1 means it dominates; use the full range in between.',
		'Judge the overall feeling a listener gets, not just individual words.',
		'Respond with ONLY a JSON object, no prose, with this shape (replace every number with your own rating — do NOT leave them all at 0; at least one mood must be above 0):',
		'{"scores":{"happy":0.1,"chill":0.8,"sad":0.2,"romantic":0.6,"energetic":0.1,"focus":0.3},"reason":"<one short sentence>"}',
		'',
		`Title: ${input.title}`,
		`Artist: ${input.artist}`,
		'Lyrics:',
		input.lyrics.slice(0, 2000)
	].join('\n');
}

function clamp01(n: unknown): number {
	const v = typeof n === 'number' && Number.isFinite(n) ? n : 0;
	return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Parse a model's reply into an AiMoodResult, tolerating the usual messiness: code
 * fences, leading prose, trailing text. We extract the first {...} block and read
 * only the dimensions we know. Throws if no JSON object is present at all.
 */
export function parseMoodResponse(text: string): AiMoodResult {
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start === -1 || end === -1 || end < start) {
		throw new Error('No JSON object in model response');
	}
	const parsed = JSON.parse(text.slice(start, end + 1)) as {
		scores?: Record<string, unknown>;
		reason?: unknown;
	};
	const rawScores = parsed.scores ?? {};
	const scores: Partial<Record<MoodDimension, number>> = {};
	for (const dim of DIMS) {
		const v = clamp01(rawScores[dim]);
		if (v > 0) scores[dim] = v;
	}
	const reason = typeof parsed.reason === 'string' ? parsed.reason.trim() : '';
	return { scores, reason };
}
