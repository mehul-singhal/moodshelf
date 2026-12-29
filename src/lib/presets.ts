import { MOOD_BY_KEY, type MoodDimension } from './moods';

/**
 * Context presets — one-click custom categories that show off mood DEPTH: they match
 * secondary moods (a dimension's score, not just the single winner) and the two AI axes
 * (valence = how positive, energy = how intense), AND-ed together. One analyze gives every
 * song a full vector, so these fill instantly from stored scores — no extra cost.
 */

/** A single human-authored condition, before it's encoded into a stored rule row. */
export type PresetRuleSpec =
	| { field: 'mood'; mood: MoodDimension }
	| { field: 'language' | 'genre' | 'artist'; value: string }
	| { field: 'mood_score'; mood: MoodDimension; op: 'gte' | 'lte'; value: number }
	| { field: 'valence' | 'energy'; op: 'gte' | 'lte'; value: number };

export interface Preset {
	slug: string;
	name: string;
	emoji: string;
	description: string;
	/** Which mood's color to paint the shelf with. */
	colorMood: MoodDimension;
	rules: PresetRuleSpec[];
}

/** The stored shape of a rule (matches the `rules` table columns). */
export interface RuleRowSpec {
	field: string;
	operator: string;
	value: string;
}

/** Encode a human condition into a stored rule row — the one place the wire format lives. */
export function specToRow(spec: PresetRuleSpec): RuleRowSpec {
	switch (spec.field) {
		case 'mood':
			return { field: 'mood', operator: 'equals', value: spec.mood };
		case 'language':
		case 'genre':
		case 'artist':
			return { field: spec.field, operator: 'equals', value: spec.value.trim().toLowerCase() };
		case 'mood_score':
			return { field: 'mood_score', operator: spec.op, value: `${spec.mood}:${spec.value}` };
		case 'valence':
		case 'energy':
			return { field: spec.field, operator: spec.op, value: String(spec.value) };
	}
}

export function presetColor(p: Preset): string {
	return MOOD_BY_KEY[p.colorMood].color;
}

/**
 * The shipped presets. Tuned to lean on valence/energy + secondary moods so they populate
 * from depth even when a song's single top mood is something mellow. "Motivation" is the
 * agreed confident-and-energetic-and-high-energy set.
 */
export const PRESETS: Preset[] = [
	{
		slug: 'motivation',
		name: 'Motivation',
		emoji: '💪',
		description: 'Confident and energetic with real drive — gym, grind, pep-up.',
		colorMood: 'confident',
		rules: [
			{ field: 'mood_score', mood: 'confident', op: 'gte', value: 0.3 },
			{ field: 'mood_score', mood: 'energetic', op: 'gte', value: 0.3 },
			{ field: 'energy', op: 'gte', value: 0.5 }
		]
	},
	{
		slug: 'party',
		name: 'Party',
		emoji: '🎉',
		description: 'High-energy and upbeat — turn it up.',
		colorMood: 'energetic',
		rules: [
			{ field: 'mood_score', mood: 'energetic', op: 'gte', value: 0.35 },
			{ field: 'energy', op: 'gte', value: 0.6 },
			{ field: 'valence', op: 'gte', value: 0.5 }
		]
	},
	{
		slug: 'feel-good',
		name: 'Feel-Good',
		emoji: '☀️',
		description: 'Bright and positive with a bit of lift.',
		colorMood: 'happy',
		rules: [
			{ field: 'valence', op: 'gte', value: 0.6 },
			{ field: 'energy', op: 'gte', value: 0.4 }
		]
	},
	{
		slug: 'rainy-day',
		name: 'Rainy Day',
		emoji: '🌧️',
		description: 'Low-energy and wistful — the mellow, reflective pile.',
		colorMood: 'nostalgic',
		rules: [
			{ field: 'energy', op: 'lte', value: 0.4 },
			{ field: 'valence', op: 'lte', value: 0.55 }
		]
	},
	{
		slug: 'wind-down',
		name: 'Wind Down',
		emoji: '🌙',
		description: 'Calm and chilled for the end of the day.',
		colorMood: 'chill',
		rules: [
			{ field: 'mood_score', mood: 'chill', op: 'gte', value: 0.3 },
			{ field: 'energy', op: 'lte', value: 0.35 }
		]
	},
	{
		slug: 'focus-flow',
		name: 'Focus Flow',
		emoji: '🎧',
		description: 'Steady, unobtrusive concentration music — present but not distracting.',
		colorMood: 'focus',
		rules: [
			{ field: 'mood_score', mood: 'focus', op: 'gte', value: 0.3 },
			{ field: 'energy', op: 'gte', value: 0.3 },
			{ field: 'energy', op: 'lte', value: 0.6 }
		]
	}
];

export const PRESET_BY_SLUG = new Map(PRESETS.map((p) => [p.slug, p]));
