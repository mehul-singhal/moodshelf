import { describe, it, expect, beforeEach } from 'vitest';
import { openDatabase, type DB } from '../db/connection';
import { createRepositories, type Repositories } from '../db/repositories';
import { seedDemoLibrary } from '../providers/demo/seed';
import { analyzeLibrary, analyzeNewTracks } from './analyze';

let db: DB;
let repos: Repositories;
let userId: string;

beforeEach(() => {
	db = openDatabase(':memory:');
	repos = createRepositories(db);
	userId = repos.users.create({ displayName: 'Test' }).id;
	seedDemoLibrary(repos, userId);
});

describe('analyzeLibrary', () => {
	it('scores every track and seeds the twelve mood categories', async () => {
		const stats = await analyzeLibrary(repos, userId);
		expect(stats.scored).toBe(200);
		const moodCats = repos.categories.moodCategoryMap(userId);
		expect(moodCats.size).toBe(12);
		// every track has mood scores written
		expect(repos.moodScores.listByUser(userId).length).toBe(200 * 12);
	});

	it('most tracks get sorted and the counts add up', async () => {
		const stats = await analyzeLibrary(repos, userId);
		expect(stats.sorted + stats.needsReview + stats.unsorted).toBe(200);
		expect(stats.sorted).toBeGreaterThan(100); // demo tags are strong → mostly confident
	});

	it('is idempotent — re-running produces the same assignment count', async () => {
		await analyzeLibrary(repos, userId);
		const first = repos.assignments.listByUser(userId).length;
		await analyzeLibrary(repos, userId);
		const second = repos.assignments.listByUser(userId).length;
		expect(second).toBe(first);
	});

	it('never overwrites a manual pick (the user always wins)', async () => {
		await analyzeLibrary(repos, userId);
		const moodCats = repos.categories.moodCategoryMap(userId);
		const happy = moodCats.get('happy')!;
		const track = repos.tracks.listByUser(userId)[0];

		// User manually files the track under Happy.
		repos.assignments.upsert(userId, {
			trackId: track.id,
			categoryId: happy.id,
			source: 'manual',
			status: 'confirmed'
		});

		await analyzeLibrary(repos, userId); // re-analyze
		const after = repos.assignments.listByTrack(track.id);
		const manual = after.find((a) => a.categoryId === happy.id);
		expect(manual?.source).toBe('manual'); // survived
		// and the engine did not also add a competing signal mood assignment
		const moodAssignments = after.filter(
			(a) => moodCats.get('happy') && [...moodCats.values()].some((c) => c.id === a.categoryId)
		);
		expect(moodAssignments).toHaveLength(1);
	});

	it('uses an AI model when given and records it on the scores', async () => {
		const aiModel = {
			id: 'fake:test',
			label: 'Fake',
			kind: 'ollama' as const,
			paid: false,
			analyzeLyrics: () => Promise.resolve({ scores: { sad: 0.95 }, reason: 'forced sad' })
		};
		await analyzeLibrary(repos, userId, aiModel);
		// a track with lyrics should carry the model id on its mood scores
		const withLyrics = repos.tracks
			.listByUser(userId)
			.find((t) => repos.lyrics.get(t.identityHash)?.plainText);
		expect(withLyrics).toBeDefined();
		const scores = repos.moodScores.listByTrack(withLyrics!.id);
		expect(scores.every((s) => s.model === 'fake:test')).toBe(true);
	});

	it('assigns a custom category only when ALL its rules match ("Romantic + Hindi")', async () => {
		repos.categories.ensureDefaults(userId);
		const group = repos.categories.listGroups(userId)[0];
		const cat = repos.categories.create(userId, {
			groupId: group.id,
			name: 'Romantic + Hindi',
			kind: 'custom'
		});
		repos.rules.create(userId, {
			categoryId: cat.id,
			field: 'mood',
			operator: 'equals',
			value: 'romantic'
		});
		repos.rules.create(userId, {
			categoryId: cat.id,
			field: 'language',
			operator: 'equals',
			value: 'hindi'
		});

		await analyzeLibrary(repos, userId);

		const members = repos.assignments.listByCategory(cat.id);
		expect(members.length).toBeGreaterThan(0); // the combo exists in the demo
		for (const a of members) {
			const track = repos.tracks.get(a.trackId)!;
			expect(track.language).toBe('hindi');
			expect(a.source).toBe('rule');
		}
	});

	it('does not assign a custom category when a rule matches nothing', async () => {
		repos.categories.ensureDefaults(userId);
		const group = repos.categories.listGroups(userId)[0];
		const cat = repos.categories.create(userId, {
			groupId: group.id,
			name: 'By a nonexistent artist',
			kind: 'custom'
		});
		repos.rules.create(userId, {
			categoryId: cat.id,
			field: 'artist',
			operator: 'equals',
			value: 'Nobody Nowhere'
		});

		await analyzeLibrary(repos, userId);
		expect(repos.assignments.listByCategory(cat.id)).toHaveLength(0);
	});
});

describe('analyzeNewTracks (inbox)', () => {
	it('scores only the new tracks and leaves existing assignments intact', async () => {
		await analyzeLibrary(repos, userId);
		const scoredBefore = new Set(repos.moodScores.listByUser(userId).map((s) => s.trackId)).size;
		const assignmentsBefore = repos.assignments.listByUser(userId).length;

		// Add a new, clearly-happy track (with a crowd-tag signal) — not yet analyzed.
		const connectionId = repos.connections.listByUser(userId)[0].id;
		const [fresh] = repos.tracks.insertMany(userId, [
			{
				connectionId,
				providerTrackId: 'new-1',
				title: 'Sunbeam',
				artist: 'Tester',
				identityHash: 'hash-new-1'
			}
		]);
		repos.signals.upsert(userId, {
			trackId: fresh.id,
			kind: 'crowd_tags',
			payload: { tags: ['feel-good', 'upbeat'] }
		});

		const stats = await analyzeNewTracks(repos, userId);
		expect(stats.scored).toBe(1); // only the new one was analyzed

		const scoredAfter = new Set(repos.moodScores.listByUser(userId).map((s) => s.trackId)).size;
		expect(scoredAfter).toBe(scoredBefore + 1);
		// Existing assignments weren't cleared/rebuilt; the new track only added to the total.
		expect(repos.assignments.listByUser(userId).length).toBeGreaterThanOrEqual(assignmentsBefore);
		expect(repos.moodScores.listByTrack(fresh.id).length).toBe(12);
	});

	it('is a no-op when the inbox is empty', async () => {
		await analyzeLibrary(repos, userId);
		const stats = await analyzeNewTracks(repos, userId);
		expect(stats.scored).toBe(0);
	});
});
