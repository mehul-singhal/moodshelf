import type { MoodDimension } from '../../moods';
import type { SignalKind, Track, LyricsStatus } from '../db/schema';

/**
 * One weighted "vote" from a single signal toward one mood dimension.
 * The engine fuses many of these across signals into a per-track score.
 */
export interface MoodEvidence {
	dimension: MoodDimension;
	/** Strength of this vote, 0..1. Different signals use different typical ranges
	 *  (crowd tags are strong, behavior is weak) — that asymmetry is intentional. */
	weight: number;
	source: SignalKind;
	/** Plain-language fragment for the "why", e.g. "tagged chill, mellow". */
	detail: string;
}

/** Everything a signal might need about one track to cast its votes. */
export interface MoodSignalContext {
	track: Track;
	/** Crowd tags for the track (from the `crowd_tags` signal), lower-cased by callers or not. */
	tags: string[];
	/** Plain lyric text if we have it, else null. */
	lyrics: string | null;
	lyricsStatus: LyricsStatus | null;
	instrumental: boolean;
}

/**
 * A pluggable mood signal. New signals (AI lyric reading in Milestone 3, audio
 * features if ever available, …) implement this and drop into the engine's list
 * without the fusion logic changing.
 */
export interface MoodSignalProvider {
	readonly kind: SignalKind;
	/** Return weighted evidence toward mood dimensions. May be empty (no opinion). */
	evaluate(ctx: MoodSignalContext): MoodEvidence[];
}

/** The fused result for one track across all dimensions. */
export interface FusedMood {
	/** Normalized distribution across dimensions (sums to 1, or all 0 if no evidence). */
	scores: Record<MoodDimension, number>;
	/** Dominant dimension, or null when no signal had an opinion. */
	top: MoodDimension | null;
	/** 0..1 — rises with more agreeing evidence and a clearer winner. */
	confidence: number;
	/** Human-readable explanation, e.g. "Tagged chill · genre Lo-fi · lyrics mention quiet". */
	rationale: string;
	/** The signals that contributed, for the UI's "why". */
	contributing: { source: SignalKind; detail: string }[];
}
