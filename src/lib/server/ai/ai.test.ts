import { describe, it, expect } from 'vitest';
import { openDatabase, type DB } from '../db/connection';
import { createRepositories, type Repositories } from '../db/repositories';
import { parseMoodResponse, buildMoodPrompt } from './prompt';
import { classifyModel } from './registry';
import { aiMoodReading } from './evidence';
import { getAiConfig, setAiConfig, getActiveModel } from './config';
import type { AiModel } from './types';
import type { MoodSignalContext } from '../mood/types';
import type { Track } from '../db/schema';

function track(p: Partial<Track> = {}): Track {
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
		identityHash: 'h',
		playCount: 0,
		skipCount: 0,
		lastPlayedAt: null,
		dateAdded: null,
		firstSeenAt: 0,
		createdAt: 0,
		...p
	};
}
function ctx(p: Partial<MoodSignalContext> = {}): MoodSignalContext {
	return { track: track(), tags: [], lyrics: null, lyricsStatus: null, instrumental: false, ...p };
}

describe('prompt parsing', () => {
	it('names every mood dimension in the prompt', () => {
		const p = buildMoodPrompt({ title: 'T', artist: 'A', lyrics: 'la la' });
		for (const d of ['happy', 'chill', 'sad', 'romantic', 'energetic', 'focus']) {
			expect(p).toContain(d);
		}
	});

	it('extracts JSON from a messy fenced reply, clamps and drops zeros', () => {
		const reply =
			'Sure!\n```json\n{"scores":{"sad":0.9,"chill":0.2,"happy":0,"energetic":1.5},"reason":"melancholy"}\n```';
		const r = parseMoodResponse(reply);
		expect(r.scores.sad).toBe(0.9);
		expect(r.scores.chill).toBe(0.2);
		expect(r.scores.happy).toBeUndefined(); // zero dropped
		expect(r.scores.energetic).toBe(1); // clamped to 1
		expect(r.reason).toBe('melancholy');
	});

	it('throws when there is no JSON object', () => {
		expect(() => parseMoodResponse('I cannot help with that')).toThrow();
	});
});

describe('model classification', () => {
	it('flags embedding models unusable', () => {
		expect(classifyModel('nomic-embed-text').status).toBe('unusable');
		expect(classifyModel('mxbai', ['embedding']).status).toBe('unusable');
	});
	it('marks known-good families recommended and unknowns usable', () => {
		expect(classifyModel('llama3.2:3b').status).toBe('recommended');
		expect(classifyModel('some-random-model:7b').status).toBe('usable');
	});
	it('treats a model that can complete as usable even if it also does vision', () => {
		expect(classifyModel('llava', ['completion', 'vision']).status).not.toBe('unusable');
	});
});

describe('aiMoodReading', () => {
	const fakeModel: AiModel = {
		id: 'fake',
		label: 'Fake',
		kind: 'ollama',
		paid: false,
		analyzeLyrics: () =>
			Promise.resolve({
				scores: { sad: 0.8, chill: 0.3 },
				reason: 'rainy and slow',
				valence: 0.2,
				energy: 0.1
			})
	};

	it('converts AI scores to weighted evidence tagged as ai, and keeps valence/energy', async () => {
		const r = await aiMoodReading(fakeModel, ctx({ lyrics: 'the grey rain' }));
		expect(r.evidence.length).toBe(2);
		expect(r.evidence.every((e) => e.source === 'ai')).toBe(true);
		expect(r.evidence.find((e) => e.dimension === 'sad')!.detail).toContain('rainy and slow');
		expect(r.valence).toBe(0.2);
		expect(r.energy).toBe(0.1);
	});

	it('returns nothing for instrumentals or when lyrics are missing', async () => {
		expect((await aiMoodReading(fakeModel, ctx({ lyrics: null }))).evidence).toHaveLength(0);
		expect(
			(await aiMoodReading(fakeModel, ctx({ lyrics: 'x', instrumental: true }))).evidence
		).toHaveLength(0);
	});

	it('degrades to no evidence if the model throws (never breaks analysis)', async () => {
		const broken: AiModel = {
			...fakeModel,
			analyzeLyrics: () => Promise.reject(new Error('down'))
		};
		expect((await aiMoodReading(broken, ctx({ lyrics: 'x' }))).evidence).toHaveLength(0);
	});
});

describe('AI config', () => {
	let db: DB;
	let repos: Repositories;
	let userId: string;
	function setup() {
		db = openDatabase(':memory:');
		repos = createRepositories(db);
		userId = repos.users.create({ displayName: 'T' }).id;
	}

	it('defaults to off and round-trips a local config', () => {
		setup();
		expect(getAiConfig(repos, userId).mode).toBe('off');
		setAiConfig(repos, userId, { mode: 'local', ollamaModel: 'llama3.2:3b' });
		expect(getAiConfig(repos, userId).ollamaModel).toBe('llama3.2:3b');
		const model = getActiveModel(repos, userId);
		expect(model?.kind).toBe('ollama');
		expect(model?.paid).toBe(false);
	});

	it('builds a paid cloud model when fully configured', () => {
		setup();
		setAiConfig(repos, userId, {
			mode: 'cloud',
			baseUrl: 'https://api.openai.com/v1',
			apiKey: 'sk-x',
			cloudModel: 'gpt-4o-mini'
		});
		const model = getActiveModel(repos, userId);
		expect(model?.kind).toBe('openai-compatible');
		expect(model?.paid).toBe(true);
	});
});
