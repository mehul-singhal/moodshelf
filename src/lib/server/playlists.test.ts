import { describe, it, expect, beforeEach } from 'vitest';
import { openDatabase, type DB } from './db/connection';
import { createRepositories, type Repositories } from './db/repositories';
import { seedDemoLibrary } from './providers/demo/seed';
import { analyzeLibrary } from './mood/analyze';
import { planPlaylists, applyPlaylists, playlistToM3U, DEFAULT_MIN_SIZE } from './playlists';

let db: DB;
let repos: Repositories;
let userId: string;

beforeEach(async () => {
	db = openDatabase(':memory:');
	repos = createRepositories(db);
	userId = repos.users.create({ displayName: 'Test' }).id;
	seedDemoLibrary(repos, userId);
	await analyzeLibrary(repos, userId);
});

describe('planPlaylists', () => {
	it('creates one app playlist per visible category (idempotently)', () => {
		planPlaylists(repos, userId);
		const first = repos.playlists.listByUser(userId).length;
		const categories = repos.categories.listByUser(userId).filter((c) => !c.hidden).length;
		expect(first).toBe(categories);
		planPlaylists(repos, userId); // run again
		expect(repos.playlists.listByUser(userId).length).toBe(first); // no duplicates
	});

	it('before any sync, every confirmed track is a pending add', () => {
		const plans = planPlaylists(repos, userId);
		const happy = plans.find((p) => p.moodKey === 'happy')!;
		expect(happy.desired.length).toBeGreaterThan(0);
		expect(happy.toAdd.length).toBe(happy.desired.length);
		expect(happy.toRemove.length).toBe(0);
		expect(happy.pendingCount).toBe(happy.desired.length);
	});
});

describe('applyPlaylists (safe writer)', () => {
	it('commits membership and is a no-op the second time', () => {
		const first = applyPlaylists(repos, userId);
		expect(first.synced).toBeGreaterThan(0);
		expect(first.added).toBeGreaterThan(0);

		const opsAfterFirst = repos.writeOps.listByUser(userId).length;

		// Re-running changes nothing: no pending diff, so no write and no new audit rows.
		const second = applyPlaylists(repos, userId);
		expect(second.synced).toBe(0);
		expect(second.added).toBe(0);
		expect(repos.writeOps.listByUser(userId).length).toBe(opsAfterFirst);

		// And the plan now shows zero pending for a synced mood playlist.
		const plans = planPlaylists(repos, userId);
		const synced = plans.find((p) => p.status === 'synced' && !p.belowMinSize)!;
		expect(synced.pendingCount).toBe(0);
	});

	it('reflects a manual move as an add here and a remove there on the next sync', () => {
		applyPlaylists(repos, userId);

		// Move one chill track to Happy by hand.
		const moods = repos.categories.moodCategoryMap(userId);
		const chill = moods.get('chill')!;
		const happy = moods.get('happy')!;
		const chillTrackId = repos.assignments
			.listByCategory(chill.id)
			.find((a) => a.status === 'confirmed')!.trackId;
		repos.assignments.remove(chillTrackId, chill.id);
		repos.assignments.upsert(userId, {
			trackId: chillTrackId,
			categoryId: happy.id,
			source: 'manual',
			status: 'confirmed'
		});

		const plans = planPlaylists(repos, userId);
		expect(
			plans.find((p) => p.moodKey === 'chill')!.toRemove.some((t) => t.id === chillTrackId)
		).toBe(true);
		expect(plans.find((p) => p.moodKey === 'happy')!.toAdd.some((t) => t.id === chillTrackId)).toBe(
			true
		);
	});

	it('skips a playlist below the minimum size instead of writing it', () => {
		// A brand-new custom category with a single confirmed track is below DEFAULT_MIN_SIZE.
		const group = repos.categories.listGroups(userId)[0];
		const tiny = repos.categories.create(userId, {
			groupId: group.id,
			name: 'Tiny',
			kind: 'custom'
		});
		const t = repos.tracks.listByUser(userId)[0];
		repos.assignments.upsert(userId, {
			trackId: t.id,
			categoryId: tiny.id,
			source: 'rule',
			status: 'confirmed'
		});

		const plan = planPlaylists(repos, userId).find((p) => p.name === 'Tiny')!;
		expect(plan.desired.length).toBeLessThan(DEFAULT_MIN_SIZE);
		expect(plan.belowMinSize).toBe(true);

		applyPlaylists(repos, userId);
		const skipped = repos.writeOps
			.listByUser(userId)
			.find((o) => o.target === 'Tiny' && o.status === 'skipped');
		expect(skipped).toBeTruthy();
	});
});

describe('playlistToM3U', () => {
	it('exports a valid Extended M3U for a synced playlist', () => {
		applyPlaylists(repos, userId);
		const plan = planPlaylists(repos, userId).find((p) => p.desired.length > 0)!;
		const m3u = playlistToM3U(repos, userId, plan.playlistId);
		expect(m3u.startsWith('#EXTM3U')).toBe(true);
		expect(m3u).toContain('#EXTINF:');
		expect(m3u.split('\n').filter((l) => l.startsWith('#EXTINF:')).length).toBe(
			plan.desired.length
		);
	});
});
