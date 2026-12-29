import { describe, it, expect } from 'vitest';
import { crowdTagsSignal } from './crowdTags';
import type { MoodSignalContext } from '../types';

function ctx(tags: string[]): MoodSignalContext {
	return {
		// Only `tags` matters for this signal.
		track: {} as MoodSignalContext['track'],
		tags,
		lyrics: null,
		lyricsStatus: null,
		instrumental: false
	};
}

describe('crowdTagsSignal fuzzy matching (Last.fm-style tags)', () => {
	it('maps common freeform tags to moods via exact + substring', () => {
		const ev = crowdTagsSignal.evaluate(ctx(['Mellow', 'chillout', 'relaxing']));
		expect(ev.every((e) => e.dimension === 'chill')).toBe(true);
	});

	it('handles the plain "happy"/"sad" tags that the old lexicon missed', () => {
		expect(crowdTagsSignal.evaluate(ctx(['happy']))[0].dimension).toBe('happy');
		expect(crowdTagsSignal.evaluate(ctx(['melancholic']))[0].dimension).toBe('sad');
	});

	it('accumulates weight when several tags agree', () => {
		const one = crowdTagsSignal.evaluate(ctx(['romantic']));
		const many = crowdTagsSignal.evaluate(ctx(['romantic', 'love', 'sensual']));
		expect(many[0].weight).toBeGreaterThan(one[0].weight);
	});

	it('ignores tags it does not recognize', () => {
		expect(crowdTagsSignal.evaluate(ctx(['2010s', 'seen live', 'british']))).toEqual([]);
	});
});
