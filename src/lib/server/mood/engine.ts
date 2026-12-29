import { fuseMood } from './fuse';
import { crowdTagsSignal } from './signals/crowdTags';
import { genreMapSignal } from './signals/genreMap';
import { lyricsSignal } from './signals/lyrics';
import { behaviorSignal } from './signals/behavior';
import type { FusedMood, MoodSignalContext, MoodSignalProvider } from './types';

/**
 * The default signal set, strongest-first for readability (order doesn't affect the
 * fused result). Milestone 3 will prepend an AI lyrics reader here; nothing else
 * in the engine needs to change for that.
 */
export const DEFAULT_SIGNALS: MoodSignalProvider[] = [
	crowdTagsSignal,
	genreMapSignal,
	lyricsSignal,
	behaviorSignal
];

/** Run every signal over one track and fuse their evidence into a mood result. */
export function analyzeTrack(
	ctx: MoodSignalContext,
	signals: MoodSignalProvider[] = DEFAULT_SIGNALS
): FusedMood {
	const evidence = signals.flatMap((s) => s.evaluate(ctx));
	return fuseMood(evidence);
}

export { fuseMood, CONFIDENCE_THRESHOLD } from './fuse';
export type { FusedMood, MoodEvidence, MoodSignalContext, MoodSignalProvider } from './types';
