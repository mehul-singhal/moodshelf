/** The built-in mood dimensions the engine scores against.
 *  Defined here (client-safe) and re-exported by the server schema, so UI code never
 *  has to import from $lib/server.
 *
 *  Twelve moods, one per family in the mood taxonomy, so a single analysis scores every
 *  song across the full emotional range — giving custom categories plenty to slice on. */
export type MoodDimension =
	| 'happy'
	| 'playful'
	| 'confident'
	| 'energetic'
	| 'romantic'
	| 'chill'
	| 'dreamy'
	| 'focus'
	| 'nostalgic'
	| 'sad'
	| 'dark'
	| 'angry';

/** Display metadata for each mood dimension, shared across the UI.
 *  `color` points at a CSS token so light/dark theming is automatic.
 *  `cue` is a short classifier hint (from the taxonomy) fed to the AI prompt. */
export interface MoodMeta {
	key: MoodDimension;
	label: string;
	color: string;
	cue: string;
}

export const MOODS: MoodMeta[] = [
	{
		key: 'happy',
		label: 'Happy',
		color: 'var(--mood-happy)',
		cue: 'bright, cheerful, upbeat, feel-good, major-key joy'
	},
	{
		key: 'playful',
		label: 'Playful',
		color: 'var(--mood-playful)',
		cue: 'cheeky, bouncy, fun, quirky, lighthearted, funky'
	},
	{
		key: 'confident',
		label: 'Confident',
		color: 'var(--mood-confident)',
		cue: 'swagger, bold, empowering, triumphant, self-assured'
	},
	{
		key: 'energetic',
		label: 'Energetic',
		color: 'var(--mood-energetic)',
		cue: 'high-energy, hype, fast-paced, party, adrenaline, driving'
	},
	{
		key: 'romantic',
		label: 'Romantic',
		color: 'var(--mood-romantic)',
		cue: 'affectionate, tender, love-struck, intimate, sensual, devoted'
	},
	{
		key: 'chill',
		label: 'Chill',
		color: 'var(--mood-chill)',
		cue: 'laid-back, calm, relaxed, peaceful, cozy, easygoing'
	},
	{
		key: 'dreamy',
		label: 'Dreamy',
		color: 'var(--mood-dreamy)',
		cue: 'hazy, ethereal, floating, atmospheric, cinematic, otherworldly'
	},
	{
		key: 'focus',
		label: 'Focus',
		color: 'var(--mood-focus)',
		cue: 'steady, minimal, hypnotic, flow-state, non-distracting'
	},
	{
		key: 'nostalgic',
		label: 'Nostalgic',
		color: 'var(--mood-nostalgic)',
		cue: 'bittersweet, wistful, longing for the past, melancholic warmth'
	},
	{
		key: 'sad',
		label: 'Sad',
		color: 'var(--mood-sad)',
		cue: 'sorrowful, heartbroken, lonely, somber, tearful'
	},
	{
		key: 'dark',
		label: 'Dark',
		color: 'var(--mood-dark)',
		cue: 'ominous, moody, brooding, mysterious, gritty, bleak'
	},
	{
		key: 'angry',
		label: 'Angry',
		color: 'var(--mood-angry)',
		cue: 'furious, aggressive, intense, confrontational, cathartic, tense'
	}
];

export const MOOD_BY_KEY: Record<MoodDimension, MoodMeta> = Object.fromEntries(
	MOODS.map((m) => [m.key, m])
) as Record<MoodDimension, MoodMeta>;
