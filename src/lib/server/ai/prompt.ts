import { MOODS, type MoodDimension } from '../../moods';
import type { AiLyricsInput, AiMoodResult } from './types';

const DIMS = MOODS.map((m) => m.key);
/** Short "slug — cue" lines so a small model knows what each mood means. */
const MOOD_GUIDE = MOODS.map((m) => `${m.key}: ${m.cue}`).join('\n');

/**
 * The instruction we give any model: read the lyrics, rate each mood 0..1, estimate
 * overall valence/energy, and return strict JSON. Kept provider-agnostic and
 * deterministic (no few-shot fluff) so the same prompt works for a 1B local model and a
 * frontier cloud model.
 */
export function buildMoodPrompt(input: AiLyricsInput): string {
	const dims = DIMS.join(', ');
	return [
		'You classify the MOOD of a song from its lyrics.',
		`Rate how strongly the song expresses each of these moods on a scale of 0 to 1: ${dims}.`,
		'Here is what each mood means:',
		MOOD_GUIDE,
		'0 means the mood is absent, 1 means it dominates; use the full range in between.',
		'Also estimate two overall axes 0 to 1: "valence" (0 = bleak/negative, 1 = bright/positive) and "energy" (0 = still/quiet, 1 = frantic/intense).',
		'Judge the overall feeling a listener gets, not just individual words.',
		'Respond with ONLY a JSON object, no prose, with this shape (replace every number with your own rating — do NOT leave the moods all at 0; at least one mood must be above 0):',
		'{"scores":{"happy":0.1,"chill":0.8,"nostalgic":0.4,"sad":0.2},"valence":0.6,"energy":0.3,"reason":"<one short sentence>"}',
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

function optClamp01(n: unknown): number | null {
	return typeof n === 'number' && Number.isFinite(n) ? clamp01(n) : null;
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
		valence?: unknown;
		energy?: unknown;
	};
	const rawScores = parsed.scores ?? {};
	const scores: Partial<Record<MoodDimension, number>> = {};
	for (const dim of DIMS) {
		const v = clamp01(rawScores[dim]);
		if (v > 0) scores[dim] = v;
	}
	const reason = typeof parsed.reason === 'string' ? parsed.reason.trim() : '';
	return { scores, reason, valence: optClamp01(parsed.valence), energy: optClamp01(parsed.energy) };
}
