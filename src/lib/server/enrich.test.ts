import { describe, it, expect, beforeEach } from 'vitest';
import { openDatabase, type DB } from './db/connection';
import { createRepositories, type Repositories } from './db/repositories';
import { enrichableCount } from './enrich';
import type { ProviderCapabilities } from './providers/types';

const CAPS: ProviderCapabilities = {
	canReadLibrary: true,
	canCreatePlaylist: false,
	canAddTracks: false,
	canRemoveTracks: false,
	canDeletePlaylist: false,
	canReadLyrics: false,
	supportsAutoSort: true,
	isLocalOnly: true
};

let db: DB;
let repos: Repositories;
let userId: string;
let connectionId: string;

beforeEach(() => {
	db = openDatabase(':memory:');
	repos = createRepositories(db);
	userId = repos.users.create({ displayName: 'Test' }).id;
	connectionId = repos.connections.create(userId, {
		providerType: 'demo',
		displayName: 'Demo',
		capabilities: CAPS
	}).id;
	repos.tracks.insertMany(userId, [
		{ connectionId, providerTrackId: '1', title: 'One', artist: 'A', identityHash: 'h1' },
		{ connectionId, providerTrackId: '2', title: 'Two', artist: 'B', identityHash: 'h2' }
	]);
});

describe('enrichableCount (resumable enrichment)', () => {
	it('counts tracks missing lyrics, and drops them as lyrics are cached', () => {
		expect(enrichableCount(repos, userId, false)).toBe(2);
		repos.lyrics.upsert({
			identityHash: 'h1',
			source: 'lrclib',
			status: 'found',
			plainText: 'la la',
			hasSynced: false,
			instrumental: false
		});
		expect(enrichableCount(repos, userId, false)).toBe(1);
		repos.lyrics.upsert({
			identityHash: 'h2',
			source: 'lrclib',
			status: 'not_found',
			plainText: null,
			hasSynced: false,
			instrumental: false
		});
		expect(enrichableCount(repos, userId, false)).toBe(0); // a cached "not_found" still counts as done
	});

	it('also counts missing crowd tags when a Last.fm key is present', () => {
		// Give both tracks lyrics so only tags are outstanding.
		repos.lyrics.upsert({
			identityHash: 'h1',
			source: 'lrclib',
			status: 'found',
			plainText: 'x',
			hasSynced: false,
			instrumental: false
		});
		repos.lyrics.upsert({
			identityHash: 'h2',
			source: 'lrclib',
			status: 'found',
			plainText: 'y',
			hasSynced: false,
			instrumental: false
		});
		expect(enrichableCount(repos, userId, false)).toBe(0); // lyrics-only: nothing left
		expect(enrichableCount(repos, userId, true)).toBe(2); // with tags: both need tags

		const t1 = repos.tracks.listByUser(userId)[0];
		repos.signals.upsert(userId, {
			trackId: t1.id,
			kind: 'crowd_tags',
			payload: { tags: ['chill'] }
		});
		expect(enrichableCount(repos, userId, true)).toBe(1);
	});
});
