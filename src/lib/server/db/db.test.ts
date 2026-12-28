import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { openDatabase, type DB } from './connection';
import { runMigrations } from './migrate';
import { createRepositories } from './repositories';

/** A track needs a real connection (FK), so seed one directly for these tests. */
function seedConnection(db: DB, userId: string): string {
	const id = randomUUID();
	db.prepare(
		`INSERT INTO connections (id, user_id, provider_type, display_name, capabilities_json, created_at)
		 VALUES (?, ?, 'demo', 'Demo', '{}', ?)`
	).run(id, userId, Date.now());
	return id;
}

describe('data layer', () => {
	it('runs migrations once and is idempotent', () => {
		const db = openDatabase(':memory:');
		// openDatabase already migrated; a second run should apply nothing.
		expect(runMigrations(db)).toEqual([]);
		const names = (
			db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]
		).map((t) => t.name);
		expect(names).toContain('tracks');
		expect(names).toContain('mood_scores');
		expect(names).toContain('settings');
		db.close();
	});

	it('creates and reads a user', () => {
		const db = openDatabase(':memory:');
		const repos = createRepositories(db);
		const user = repos.users.create({ displayName: 'Mehul' });
		expect(user.id).toBeTruthy();
		expect(repos.users.get(user.id)?.displayName).toBe('Mehul');
		db.close();
	});

	it('inserts tracks and scopes reads by user', () => {
		const db = openDatabase(':memory:');
		const repos = createRepositories(db);
		const a = repos.users.create({ displayName: 'A' });
		const b = repos.users.create({ displayName: 'B' });
		const connA = seedConnection(db, a.id);
		const connB = seedConnection(db, b.id);

		repos.tracks.insertMany(a.id, [
			{
				connectionId: connA,
				providerTrackId: 't1',
				title: 'Song 1',
				artist: 'X',
				identityHash: 'h1'
			},
			{
				connectionId: connA,
				providerTrackId: 't2',
				title: 'Song 2',
				artist: 'Y',
				identityHash: 'h2'
			}
		]);
		repos.tracks.insertMany(b.id, [
			{
				connectionId: connB,
				providerTrackId: 't1',
				title: 'Other',
				artist: 'Z',
				identityHash: 'h3'
			}
		]);

		expect(repos.tracks.countByUser(a.id)).toBe(2);
		expect(repos.tracks.countByUser(b.id)).toBe(1);

		const aTracks = repos.tracks.listByUser(a.id);
		expect(aTracks.map((t) => t.title)).toEqual(['Song 1', 'Song 2']); // ordered by artist, title
		expect(aTracks.every((t) => t.userId === a.id)).toBe(true);
		db.close();
	});

	it('enforces foreign keys (a track requires a real connection)', () => {
		const db = openDatabase(':memory:');
		const repos = createRepositories(db);
		const user = repos.users.create();
		expect(() =>
			repos.tracks.insertMany(user.id, [
				{
					connectionId: 'does-not-exist',
					providerTrackId: 't',
					title: 'T',
					artist: 'A',
					identityHash: 'h'
				}
			])
		).toThrow();
		db.close();
	});
});
