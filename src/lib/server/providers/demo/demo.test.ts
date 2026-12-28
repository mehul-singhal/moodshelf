import { describe, it, expect } from 'vitest';
import { openDatabase } from '../../db/connection';
import { createRepositories } from '../../db/repositories';
import { DemoProvider, DEMO_CAPABILITIES } from './index';
import { buildDemoCatalog } from './catalog';
import { seedDemoLibrary } from './seed';

describe('demo provider', () => {
	it('builds a deterministic catalog of 200 varied songs', async () => {
		const provider = new DemoProvider();
		const tracks = await provider.listTracks();
		expect(tracks.length).toBe(200);

		// Deterministic: two independent builds produce identical songs.
		expect(buildDemoCatalog()[42]).toEqual(buildDemoCatalog()[42]);

		const catalog = provider.getCatalog();
		const genres = new Set(catalog.map((s) => s.genre));
		expect(genres.size).toBeGreaterThan(3);
		expect(catalog.filter((s) => s.lyricsStatus === 'found').length).toBeGreaterThan(0);
		expect(catalog.filter((s) => s.instrumental).length).toBeGreaterThan(0);
		expect(catalog.filter((s) => s.lyricsStatus === 'not_found').length).toBeGreaterThan(0);
	});

	it('advertises full sandbox capabilities', () => {
		expect(DEMO_CAPABILITIES.canReadLibrary).toBe(true);
		expect(DEMO_CAPABILITIES.supportsAutoSort).toBe(true);
		expect(DEMO_CAPABILITIES.canReadLyrics).toBe(true);
	});

	it('seeds the full library (tracks, lyrics cache, signals) into the database', () => {
		const db = openDatabase(':memory:');
		const repos = createRepositories(db);
		const user = repos.users.create({ displayName: 'Demo' });

		const result = seedDemoLibrary(repos, user.id);

		expect(result.trackCount).toBe(200);
		expect(repos.tracks.countByUser(user.id)).toBe(200);
		expect(result.lyricsFound + result.instrumental + result.noLyrics).toBe(200);
		expect(result.noLyrics).toBeGreaterThan(0); // the fallback path has data to exercise
		expect(result.signalCount).toBe(200);

		const first = repos.tracks.listByUser(user.id)[0];
		const signals = repos.signals.listByTrack(first.id);
		expect(signals.some((s) => s.kind === 'crowd_tags')).toBe(true);
		expect(repos.lyrics.get(first.identityHash)).not.toBeNull();

		db.close();
	});
});
