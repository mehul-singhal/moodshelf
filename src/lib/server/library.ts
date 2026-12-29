import { MOODS, MOOD_BY_KEY, type MoodDimension } from '../moods';
import type { Repositories } from './db/repositories';
import type { Assignment } from './db/schema';

export interface ShelfTrackView {
	id: string;
	title: string;
	artist: string;
	why: string;
	/** 0..1 for a signal suggestion; null for a manual pick (shown as "Your pick"). */
	confidence: number | null;
	manual: boolean;
}

export interface MoodShelfView {
	key: MoodDimension;
	label: string;
	color: string;
	count: number;
	tracks: ShelfTrackView[];
}

export interface LibraryView {
	analyzed: boolean;
	trackCount: number;
	shelves: MoodShelfView[];
	reviewCount: number;
	unsortedCount: number;
}

const MAX_PER_SHELF = 14;

/** Map of mood-category id → its dimension, for classifying assignments. */
function moodCategoryIndex(repos: Repositories, userId: string) {
	const byDim = repos.categories.moodCategoryMap(userId);
	const dimById = new Map<string, MoodDimension>();
	for (const [dim, cat] of byDim) dimById.set(cat.id, dim);
	return { byDim, dimById };
}

/** The Library home: confirmed mood shelves, plus review/unsorted counts. */
export function getLibrary(repos: Repositories, userId: string): LibraryView {
	const tracks = repos.tracks.listByUser(userId);
	const analyzed = repos.moodScores.listByUser(userId).length > 0;
	const { dimById } = moodCategoryIndex(repos, userId);

	const assignments = repos.assignments.listByUser(userId);
	// The single mood assignment per track (there is at most one, by resolver design).
	const moodByTrack = new Map<string, Assignment>();
	for (const a of assignments) {
		if (dimById.has(a.categoryId)) moodByTrack.set(a.trackId, a);
	}

	const buckets = new Map<MoodDimension, ShelfTrackView[]>();
	const counts = new Map<MoodDimension, number>();
	let reviewCount = 0;
	let unsortedCount = 0;

	for (const t of tracks) {
		const a = moodByTrack.get(t.id);
		if (!a || a.status === 'rejected') {
			unsortedCount++;
			continue;
		}
		if (a.status === 'suggested') {
			reviewCount++;
			continue;
		}
		const dim = dimById.get(a.categoryId);
		if (!dim) continue;
		counts.set(dim, (counts.get(dim) ?? 0) + 1);
		const bucket = buckets.get(dim) ?? [];
		if (bucket.length < MAX_PER_SHELF) {
			bucket.push({
				id: t.id,
				title: t.title,
				artist: t.artist,
				why: a.reason ?? '',
				confidence: a.source === 'manual' ? null : a.confidence,
				manual: a.source === 'manual'
			});
			buckets.set(dim, bucket);
		}
	}

	const shelves: MoodShelfView[] = MOODS.filter((m) => counts.has(m.key)).map((m) => ({
		key: m.key,
		label: m.label,
		color: m.color,
		count: counts.get(m.key) ?? 0,
		tracks: buckets.get(m.key) ?? []
	}));

	return { analyzed, trackCount: tracks.length, shelves, reviewCount, unsortedCount };
}

export interface CategoryView {
	id: string;
	name: string;
	color: string | null;
	kind: string;
	count: number;
}
export interface CategoryGroupView {
	id: string;
	name: string;
	categories: CategoryView[];
}

/** All category groups with their categories and confirmed-member counts. */
export function getCategories(repos: Repositories, userId: string): CategoryGroupView[] {
	const assignments = repos.assignments.listByUser(userId);
	const confirmedByCat = new Map<string, number>();
	for (const a of assignments) {
		if (a.status === 'confirmed')
			confirmedByCat.set(a.categoryId, (confirmedByCat.get(a.categoryId) ?? 0) + 1);
	}
	const cats = repos.categories.listByUser(userId);
	const groups = repos.categories.listGroups(userId);
	return groups.map((g) => ({
		id: g.id,
		name: g.name,
		categories: cats
			.filter((c) => c.groupId === g.id)
			.map((c) => ({
				id: c.id,
				name: c.name,
				color: c.color,
				kind: c.kind,
				count: confirmedByCat.get(c.id) ?? 0
			}))
	}));
}

export interface ReviewOption {
	key: MoodDimension;
	label: string;
	color: string;
	score: number;
}
export interface ReviewItem {
	trackId: string;
	title: string;
	artist: string;
	rationale: string;
	suggestedMood: MoodDimension | null;
	suggestedConfidence: number | null;
	options: ReviewOption[];
}

/** Tracks that need a human: a low-confidence suggestion, or no signal at all. */
export function getReview(
	repos: Repositories,
	userId: string,
	limit = 100
): { items: ReviewItem[]; total: number } {
	const { dimById } = moodCategoryIndex(repos, userId);
	const assignments = repos.assignments.listByUser(userId);
	const moodByTrack = new Map<string, Assignment>();
	for (const a of assignments) if (dimById.has(a.categoryId)) moodByTrack.set(a.trackId, a);

	const items: ReviewItem[] = [];
	let total = 0;
	for (const t of repos.tracks.listByUser(userId)) {
		const a = moodByTrack.get(t.id);
		const needs = !a || a.status === 'suggested' || a.status === 'rejected';
		if (!needs) continue;
		total++;
		if (items.length >= limit) continue;

		const scores = repos.moodScores.listByTrack(t.id);
		const options: ReviewOption[] = scores
			.filter((s) => s.score > 0)
			.sort((x, y) => y.score - x.score)
			.slice(0, 3)
			.map((s) => ({
				key: s.dimension,
				label: MOOD_BY_KEY[s.dimension].label,
				color: MOOD_BY_KEY[s.dimension].color,
				score: s.score
			}));

		const suggestedMood =
			a && a.status === 'suggested' ? (dimById.get(a.categoryId) ?? null) : null;
		items.push({
			trackId: t.id,
			title: t.title,
			artist: t.artist,
			rationale: scores[0]?.rationale ?? 'No signals yet — pick a mood.',
			suggestedMood,
			suggestedConfidence: suggestedMood ? (a?.confidence ?? null) : null,
			options
		});
	}
	return { items, total };
}

/**
 * The human override from Review: set (or clear) a track's mood by hand. A manual
 * pick replaces any engine assignment and survives future re-analysis.
 */
export function setTrackMood(
	repos: Repositories,
	userId: string,
	trackId: string,
	moodKey: MoodDimension | null
): void {
	const { byDim, dimById } = moodCategoryIndex(repos, userId);
	for (const a of repos.assignments.listByTrack(trackId)) {
		if (dimById.has(a.categoryId)) repos.assignments.remove(trackId, a.categoryId);
	}
	if (moodKey) {
		const cat = byDim.get(moodKey);
		if (cat) {
			repos.assignments.upsert(userId, {
				trackId,
				categoryId: cat.id,
				source: 'manual',
				confidence: null,
				reason: `You picked ${MOOD_BY_KEY[moodKey].label}`,
				status: 'confirmed'
			});
		}
	}
}

export interface CategoryDetailView {
	id: string;
	name: string;
	color: string | null;
	kind: string;
	tracks: { id: string; title: string; artist: string; why: string; confidence: number | null }[];
}

/** One category and its confirmed member tracks (for the category detail page). */
export function getCategoryDetail(
	repos: Repositories,
	categoryId: string
): CategoryDetailView | null {
	const cat = repos.categories.get(categoryId);
	if (!cat) return null;
	const tracks = repos.assignments
		.listByCategory(categoryId)
		.filter((a) => a.status === 'confirmed')
		.map((a) => {
			const t = repos.tracks.get(a.trackId);
			return t
				? {
						id: t.id,
						title: t.title,
						artist: t.artist,
						why: a.reason ?? '',
						confidence: a.source === 'manual' ? null : a.confidence
					}
				: null;
		})
		.filter((x): x is NonNullable<typeof x> => x !== null);
	return { id: cat.id, name: cat.name, color: cat.color, kind: cat.kind, tracks };
}

/**
 * Create a custom category from a base mood plus an optional language filter —
 * the UI's lightweight rule builder (this is how "Chill + Hindi" gets made). Rules
 * are AND-ed by the engine, so the caller re-runs analysis to populate it.
 */
export function createCustomCategory(
	repos: Repositories,
	userId: string,
	input: { name: string; mood: MoodDimension; language?: string | null }
): string {
	let group = repos.categories.listGroups(userId).find((g) => g.kind === 'custom');
	if (!group)
		group = repos.categories.createGroup(userId, {
			name: 'My shelves',
			kind: 'custom',
			position: 1
		});

	const cat = repos.categories.create(userId, {
		groupId: group.id,
		name: input.name,
		kind: 'custom',
		color: MOOD_BY_KEY[input.mood].color
	});
	repos.rules.create(userId, {
		categoryId: cat.id,
		field: 'mood',
		operator: 'equals',
		value: input.mood
	});
	if (input.language && input.language.trim()) {
		repos.rules.create(userId, {
			categoryId: cat.id,
			field: 'language',
			operator: 'equals',
			value: input.language.trim().toLowerCase()
		});
	}
	return cat.id;
}

export interface InboxTrackView {
	id: string;
	title: string;
	artist: string;
	album: string | null;
	genre: string | null;
}

/** New songs that haven't been through the mood engine yet (no scores) — the inbox. */
export function getInbox(repos: Repositories, userId: string): InboxTrackView[] {
	const scored = new Set(repos.moodScores.listByUser(userId).map((s) => s.trackId));
	return repos.tracks
		.listByUser(userId)
		.filter((t) => !scored.has(t.id))
		.map((t) => ({ id: t.id, title: t.title, artist: t.artist, album: t.album, genre: t.genre }));
}
