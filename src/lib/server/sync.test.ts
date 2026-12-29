import { describe, it, expect, beforeEach } from 'vitest';
import { openDatabase, type DB } from './db/connection';
import { createRepositories, type Repositories } from './db/repositories';
import { syncProvider } from './sync';
import type { MusicProvider, ProviderCapabilities, ProviderTrack } from './providers/types';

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

/** A stand-in source that returns a fixed track list — no network, no Python, no Mac. */
class FakeProvider implements MusicProvider {
	readonly type = 'demo' as const;
	readonly displayName = 'Fake';
	readonly capabilities = CAPS;
	constructor(private readonly tracks: ProviderTrack[]) {}
	listTracks(): Promise<ProviderTrack[]> {
		return Promise.resolve(this.tracks);
	}
}

function track(id: string, title: string): ProviderTrack {
	return { providerTrackId: id, title, artist: 'Someone', durationSec: 200 };
}

let db: DB;
let repos: Repositories;
let userId: string;

beforeEach(() => {
	db = openDatabase(':memory:');
	repos = createRepositories(db);
	userId = repos.users.create({ displayName: 'Test' }).id;
});

describe('syncProvider', () => {
	it('creates a connection, inserts tracks, and logs a completed run', async () => {
		const res = await syncProvider(
			repos,
			userId,
			new FakeProvider([track('a', 'A'), track('b', 'B')])
		);
		expect(res.added).toBe(2);
		expect(res.total).toBe(2);
		expect(repos.tracks.countByUser(userId)).toBe(2);
		const runs = repos.syncRuns.listByUser(userId);
		expect(runs).toHaveLength(1);
		expect(runs[0].status).toBe('done');
		expect(runs[0].stats).toMatchObject({ added: 2, total: 2 });
	});

	it('re-syncing dedupes by provider id and only adds new arrivals', async () => {
		await syncProvider(repos, userId, new FakeProvider([track('a', 'A'), track('b', 'B')]));
		const second = await syncProvider(
			repos,
			userId,
			new FakeProvider([track('a', 'A'), track('b', 'B'), track('c', 'C')])
		);
		expect(second.added).toBe(1); // only 'c' is new
		expect(second.total).toBe(3);
		expect(repos.tracks.countByUser(userId)).toBe(3);
		// One connection reused across both syncs.
		expect(repos.connections.listByUser(userId)).toHaveLength(1);
	});

	it('records an error run when the provider throws', async () => {
		const boom: MusicProvider = {
			type: 'demo',
			displayName: 'Boom',
			capabilities: CAPS,
			listTracks: () => Promise.reject(new Error('read failed'))
		};
		await expect(syncProvider(repos, userId, boom)).rejects.toThrow('read failed');
		const runs = repos.syncRuns.listByUser(userId);
		expect(runs[0].status).toBe('error');
		expect(runs[0].stats?.error).toContain('read failed');
	});
});
