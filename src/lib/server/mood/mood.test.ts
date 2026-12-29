import { describe, it, expect } from 'vitest';
import type { Track } from '../db/schema';
import type { MoodEvidence, MoodSignalContext } from './types';
import { analyzeTrack, fuseMood, CONFIDENCE_THRESHOLD } from './engine';
import { genreMapSignal } from './signals/genreMap';
import { crowdTagsSignal } from './signals/crowdTags';
import { lyricsSignal } from './signals/lyrics';
import { behaviorSignal } from './signals/behavior';

function track(partial: Partial<Track> = {}): Track {
	return {
		id: 't1',
		userId: 'u1',
		connectionId: 'c1',
		providerTrackId: 'p1',
		title: 'Song',
		artist: 'Artist',
		album: null,
		genre: null,
		year: null,
		durationSec: 200,
		language: null,
		cloudStatus: null,
		identityHash: 'h1',
		playCount: 0,
		skipCount: 0,
		lastPlayedAt: null,
		dateAdded: null,
		firstSeenAt: 0,
		createdAt: 0,
		...partial
	};
}

function ctx(partial: Partial<MoodSignalContext> = {}): MoodSignalContext {
	return {
		track: partial.track ?? track(),
		tags: partial.tags ?? [],
		lyrics: partial.lyrics ?? null,
		lyricsStatus: partial.lyricsStatus ?? null,
		instrumental: partial.instrumental ?? false
	};
}

describe('signal providers', () => {
	it('genre map votes for the genre’s moods', () => {
		const ev = genreMapSignal.evaluate(ctx({ track: track({ genre: 'Lo-fi' }) }));
		expect(ev.some((e) => e.dimension === 'chill')).toBe(true);
	});

	it('genre map stays silent on unknown or missing genre', () => {
		expect(genreMapSignal.evaluate(ctx({ track: track({ genre: 'Polka' }) }))).toHaveLength(0);
		expect(genreMapSignal.evaluate(ctx({ track: track({ genre: null }) }))).toHaveLength(0);
	});

	it('crowd tags map to moods and stack weight per matched tag', () => {
		const one = crowdTagsSignal.evaluate(ctx({ tags: ['chill'] }));
		const two = crowdTagsSignal.evaluate(ctx({ tags: ['chill', 'mellow'] }));
		const chillOne = one.find((e) => e.dimension === 'chill');
		const chillTwo = two.find((e) => e.dimension === 'chill');
		expect(chillOne?.weight).toBeGreaterThan(0);
		expect(chillTwo!.weight).toBeGreaterThan(chillOne!.weight);
	});

	it('lyrics lexicon leans sad on sad words and is silent for instrumentals', () => {
		const sad = lyricsSignal.evaluate(
			ctx({ lyrics: 'the platform empties in the grey rain, alone' })
		);
		expect(sad.some((e) => e.dimension === 'sad')).toBe(true);
		expect(lyricsSignal.evaluate(ctx({ lyrics: null, instrumental: true }))).toHaveLength(0);
	});

	it('behavior nudges energetic for high-play/low-skip, silent with little history', () => {
		const loved = behaviorSignal.evaluate(ctx({ track: track({ playCount: 30, skipCount: 1 }) }));
		expect(loved.some((e) => e.dimension === 'energetic')).toBe(true);
		expect(
			behaviorSignal.evaluate(ctx({ track: track({ playCount: 1, skipCount: 0 }) }))
		).toHaveLength(0);
	});
});

describe('fusion', () => {
	it('agreeing signals yield a clear winner with high confidence', () => {
		const evidence: MoodEvidence[] = [
			{ dimension: 'chill', weight: 0.9, source: 'crowd_tags', detail: 'tagged chill' },
			{ dimension: 'chill', weight: 0.7, source: 'genre_map', detail: 'genre Lo-fi' },
			{ dimension: 'chill', weight: 0.6, source: 'lyrics', detail: 'lyrics mention quiet' }
		];
		const fused = fuseMood(evidence);
		expect(fused.top).toBe('chill');
		expect(fused.confidence).toBeGreaterThanOrEqual(CONFIDENCE_THRESHOLD);
		expect(fused.rationale.length).toBeGreaterThan(0);
	});

	it('a tie between moods produces low confidence (routes to Review)', () => {
		const evidence: MoodEvidence[] = [
			{ dimension: 'happy', weight: 0.8, source: 'crowd_tags', detail: 'tagged upbeat' },
			{ dimension: 'sad', weight: 0.8, source: 'lyrics', detail: 'lyrics mention rain' }
		];
		const fused = fuseMood(evidence);
		expect(fused.confidence).toBeLessThan(CONFIDENCE_THRESHOLD);
	});

	it('no evidence means no mood and zero confidence', () => {
		const fused = fuseMood([]);
		expect(fused.top).toBeNull();
		expect(fused.confidence).toBe(0);
	});
});

describe('analyzeTrack', () => {
	it('fuses all default signals into a sensible, deterministic result', () => {
		const context = ctx({
			track: track({ genre: 'Lo-fi', playCount: 20, skipCount: 2 }),
			tags: ['chill', 'mellow'],
			lyrics: 'slow the evening down and let the quiet stay'
		});
		const a = analyzeTrack(context);
		const b = analyzeTrack(context);
		expect(a.top).toBe('chill');
		expect(a).toEqual(b); // deterministic
	});
});
