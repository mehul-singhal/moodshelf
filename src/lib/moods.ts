/** The built-in mood dimensions the engine scores against.
 *  Defined here (client-safe) and re-exported by the server schema, so UI code never
 *  has to import from $lib/server. */
export type MoodDimension = 'happy' | 'chill' | 'sad' | 'romantic' | 'energetic' | 'focus';

/** Display metadata for each mood dimension, shared across the UI.
 *  `color` points at a CSS token so light/dark theming is automatic. */
export interface MoodMeta {
	key: MoodDimension;
	label: string;
	color: string;
}

export const MOODS: MoodMeta[] = [
	{ key: 'happy', label: 'Happy', color: 'var(--mood-happy)' },
	{ key: 'chill', label: 'Chill', color: 'var(--mood-chill)' },
	{ key: 'sad', label: 'Sad', color: 'var(--mood-sad)' },
	{ key: 'romantic', label: 'Romantic', color: 'var(--mood-romantic)' },
	{ key: 'energetic', label: 'Energetic', color: 'var(--mood-energetic)' },
	{ key: 'focus', label: 'Focus', color: 'var(--mood-focus)' }
];

export const MOOD_BY_KEY: Record<MoodDimension, MoodMeta> = Object.fromEntries(
	MOODS.map((m) => [m.key, m])
) as Record<MoodDimension, MoodMeta>;
