import type { MoodDimension } from '../../../moods';
import type { MoodEvidence, MoodSignalProvider } from '../types';

/**
 * Crowd tags → mood. These come from how thousands of real listeners labeled a song
 * (Last.fm in the real adapter; invented for the demo), so they're one of the strongest
 * signals we have. Last.fm tags are freeform, so we match a broad lexicon both exactly
 * and by substring ("chillout" → chill, "melancholic" → sad, "feel good" → happy).
 */
const TAG_MOODS: Record<string, MoodDimension> = {
	// happy
	'feel-good': 'happy',
	'feel good': 'happy',
	feelgood: 'happy',
	happy: 'happy',
	upbeat: 'happy',
	joyful: 'happy',
	cheerful: 'happy',
	sunny: 'happy',
	uplifting: 'happy',
	fun: 'happy',
	summer: 'happy',
	// chill
	chill: 'chill',
	chillout: 'chill',
	mellow: 'chill',
	relaxing: 'chill',
	relax: 'chill',
	'laid-back': 'chill',
	'laid back': 'chill',
	smooth: 'chill',
	lounge: 'chill',
	'late-night': 'chill',
	'late night': 'chill',
	soothing: 'chill',
	// sad
	melancholy: 'sad',
	melancholic: 'sad',
	heartbreak: 'sad',
	heartbreaking: 'sad',
	sad: 'sad',
	sadness: 'sad',
	emotional: 'sad',
	rainy: 'sad',
	lonely: 'sad',
	depressing: 'sad',
	breakup: 'sad',
	bittersweet: 'sad',
	// romantic
	romantic: 'romantic',
	love: 'romantic',
	'love song': 'romantic',
	'slow-dance': 'romantic',
	'slow dance': 'romantic',
	sensual: 'romantic',
	sexy: 'romantic',
	wedding: 'romantic',
	intimate: 'romantic',
	// energetic
	energetic: 'energetic',
	energy: 'energetic',
	workout: 'energetic',
	gym: 'energetic',
	hype: 'energetic',
	party: 'energetic',
	dance: 'energetic',
	banger: 'energetic',
	aggressive: 'angry',
	intense: 'energetic',
	// focus
	focus: 'focus',
	'deep-work': 'focus',
	'deep work': 'focus',
	concentration: 'focus',
	instrumental: 'focus',
	ambient: 'focus',
	calm: 'focus',
	meditative: 'focus',
	peaceful: 'focus',
	// playful
	playful: 'playful',
	quirky: 'playful',
	funky: 'playful',
	funk: 'playful',
	groovy: 'playful',
	goofy: 'playful',
	bouncy: 'playful',
	whimsical: 'playful',
	// confident
	confident: 'confident',
	swagger: 'confident',
	empowering: 'confident',
	badass: 'confident',
	fierce: 'confident',
	motivational: 'confident',
	powerful: 'confident',
	anthem: 'confident',
	// dreamy
	dreamy: 'dreamy',
	ethereal: 'dreamy',
	atmospheric: 'dreamy',
	cinematic: 'dreamy',
	psychedelic: 'dreamy',
	shoegaze: 'dreamy',
	dreampop: 'dreamy',
	hazy: 'dreamy',
	spacey: 'dreamy',
	// nostalgic
	nostalgia: 'nostalgic',
	nostalgic: 'nostalgic',
	retro: 'nostalgic',
	throwback: 'nostalgic',
	oldies: 'nostalgic',
	wistful: 'nostalgic',
	memories: 'nostalgic',
	// dark
	dark: 'dark',
	moody: 'dark',
	brooding: 'dark',
	mysterious: 'dark',
	gritty: 'dark',
	ominous: 'dark',
	haunting: 'dark',
	nocturnal: 'dark',
	eerie: 'dark',
	// angry
	angry: 'angry',
	anger: 'angry',
	rage: 'angry',
	furious: 'angry',
	brutal: 'angry',
	heavy: 'angry',
	violent: 'angry',
	cathartic: 'angry'
};

const KEYS = Object.keys(TAG_MOODS);

/** Map one freeform tag to a mood: exact match first, then substring either direction. */
function moodForTag(raw: string): MoodDimension | null {
	const tag = raw.toLowerCase().trim().replace(/\s+/g, ' ');
	if (!tag) return null;
	if (TAG_MOODS[tag]) return TAG_MOODS[tag];
	for (const key of KEYS) {
		if (tag.includes(key) || key.includes(tag)) return TAG_MOODS[key];
	}
	return null;
}

export const crowdTagsSignal: MoodSignalProvider = {
	kind: 'crowd_tags',
	evaluate({ tags }) {
		const matched = new Map<MoodDimension, string[]>();
		for (const raw of tags) {
			const dim = moodForTag(raw);
			if (!dim) continue;
			const list = matched.get(dim) ?? [];
			list.push(raw);
			matched.set(dim, list);
		}
		const out: MoodEvidence[] = [];
		for (const [dimension, list] of matched) {
			out.push({
				dimension,
				weight: Math.min(1, 0.45 * list.length),
				source: 'crowd_tags',
				detail: `tagged ${list.slice(0, 2).join(', ')}`
			});
		}
		return out;
	}
};
