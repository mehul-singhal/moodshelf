import type { MoodDimension } from '../../moods';

export type AiProviderKind = 'ollama' | 'openai-compatible';

/** What the AI returns after reading a song's lyrics. */
export interface AiMoodResult {
	/** Per-dimension scores in 0..1 (subset — omitted dimensions are treated as 0). */
	scores: Partial<Record<MoodDimension, number>>;
	/** One short sentence the UI can show as the "why". */
	reason: string;
	/** Overall positivity in 0..1 (0 = bleak/negative, 1 = bright/positive). Null if unknown. */
	valence?: number | null;
	/** Overall energy/intensity in 0..1 (0 = still/quiet, 1 = frantic/intense). Null if unknown. */
	energy?: number | null;
}

export interface AiLyricsInput {
	title: string;
	artist: string;
	lyrics: string;
}

/**
 * A single abstraction over "a model that can read lyrics and sense mood". Ollama
 * (local, free) and any OpenAI-compatible endpoint (cloud, paid, BYO key) both
 * implement it, so the engine and UI never branch on which one is active — switching
 * free↔premium is just swapping the instance returned by getActiveModel().
 */
export interface AiModel {
	readonly id: string;
	readonly label: string;
	readonly kind: AiProviderKind;
	readonly paid: boolean;
	analyzeLyrics(input: AiLyricsInput): Promise<AiMoodResult>;
}

export type ModelStatus = 'recommended' | 'usable' | 'unusable';

export interface InstalledModel {
	name: string;
	sizeBytes: number;
	status: ModelStatus;
	reason?: string;
}

export interface RecommendedModel {
	name: string;
	label: string;
	sizeGb: number;
	ramGb: number;
	/** Short tier shown as a badge: "Recommended", "Best quality", "Lightweight", etc. */
	tier: string;
	/** One plain-language sentence: the quality/space trade-off, so the user can choose. */
	why: string;
	/** Exactly one entry is the out-of-the-box default pick. */
	default?: boolean;
}

export interface AiConfig {
	mode: 'off' | 'local' | 'cloud';
	/** local */
	ollamaModel?: string;
	/** cloud (OpenAI-compatible) */
	baseUrl?: string;
	apiKey?: string;
	cloudModel?: string;
}
