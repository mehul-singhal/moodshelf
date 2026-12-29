import { MOODS, MOOD_BY_KEY, type MoodDimension } from '../moods';
import { PRESET_BY_SLUG, presetColor, specToRow } from '../presets';
import type { Repositories } from './db/repositories';
import type { Assignment, RuleField, RuleOperator } from './db/schema';

const MOOD_KEYS = new Set<string>(MOODS.map((m) => m.key));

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

/** A rule row as it arrives from the UI / a preset, before server-side validation. */
export interface CategoryRuleInput {
	field: string;
	operator: string;
	value: string;
}

type ValidRule = { field: RuleField; operator: RuleOperator; value: string };

/**
 * Validate one incoming rule row, normalising it into a storable rule — or null if it's
 * malformed. This is the trust boundary: the dynamic builder and presets both feed through
 * here, so bad fields/operators/ranges can never reach the engine.
 */
function validateRuleRow(row: CategoryRuleInput): ValidRule | null {
	const value = (row.value ?? '').trim();
	switch (row.field) {
		case 'mood':
			return MOOD_KEYS.has(value) ? { field: 'mood', operator: 'equals', value } : null;
		case 'language':
		case 'genre':
		case 'artist': {
			if (!value) return null;
			const op: RuleOperator = row.operator === 'contains' ? 'contains' : 'equals';
			return { field: row.field, operator: op, value: value.toLowerCase() };
		}
		case 'mood_score': {
			if (row.operator !== 'gte' && row.operator !== 'lte') return null;
			const idx = value.lastIndexOf(':');
			if (idx < 0) return null;
			const dim = value.slice(0, idx);
			const num = Number(value.slice(idx + 1));
			if (!MOOD_KEYS.has(dim) || !Number.isFinite(num) || num < 0 || num > 1) return null;
			return { field: 'mood_score', operator: row.operator, value: `${dim}:${num}` };
		}
		case 'valence':
		case 'energy': {
			if (row.operator !== 'gte' && row.operator !== 'lte') return null;
			const num = Number(value);
			if (!Number.isFinite(num) || num < 0 || num > 1) return null;
			return { field: row.field, operator: row.operator, value: String(num) };
		}
		default:
			return null;
	}
}

/** Pick a shelf color from a rule set: the first mood (top or secondary) it names. */
function colorForRules(rules: ValidRule[]): string | null {
	for (const r of rules) {
		if (r.field === 'mood' && MOOD_KEYS.has(r.value)) {
			return MOOD_BY_KEY[r.value as MoodDimension].color;
		}
		if (r.field === 'mood_score') {
			const dim = r.value.slice(0, r.value.lastIndexOf(':'));
			if (MOOD_KEYS.has(dim)) return MOOD_BY_KEY[dim as MoodDimension].color;
		}
	}
	return null;
}

/** Find (or lazily create) the user's custom-shelves group. */
function customGroup(repos: Repositories, userId: string) {
	return (
		repos.categories.listGroups(userId).find((g) => g.kind === 'custom') ??
		repos.categories.createGroup(userId, { name: 'My shelves', kind: 'custom', position: 1 })
	);
}

/**
 * Create a custom category from an arbitrary set of AND-ed conditions — the full Section-3
 * rule builder (secondary-mood thresholds, valence/energy ranges, plus the metadata filters).
 * Invalid rows are dropped; returns null if nothing valid survived. Caller re-applies rules
 * (cheap, from stored scores) to populate it.
 */
export function createCategoryFromRules(
	repos: Repositories,
	userId: string,
	input: { name: string; color?: string | null; rules: CategoryRuleInput[] }
): { id: string; ruleCount: number } | null {
	const valid: ValidRule[] = [];
	for (const row of input.rules) {
		const v = validateRuleRow(row);
		if (v) valid.push(v);
	}
	if (valid.length === 0) return null;

	const group = customGroup(repos, userId);
	const cat = repos.categories.create(userId, {
		groupId: group.id,
		name: input.name,
		kind: 'custom',
		color: input.color ?? colorForRules(valid)
	});
	for (const r of valid) {
		repos.rules.create(userId, {
			categoryId: cat.id,
			field: r.field,
			operator: r.operator,
			value: r.value
		});
	}
	return { id: cat.id, ruleCount: valid.length };
}

/**
 * Remove a CUSTOM shelf (and, by FK cascade, its rules + assignments). Mood shelves are
 * never deletable — the engine depends on them — so this refuses anything but a custom
 * category the caller owns. Songs and their mood scores are untouched. Returns whether it
 * removed anything.
 */
export function deleteCustomCategory(
	repos: Repositories,
	userId: string,
	categoryId: string
): boolean {
	const cat = repos.categories.get(categoryId);
	if (!cat || cat.userId !== userId || cat.kind !== 'custom') return false;
	repos.categories.remove(categoryId);
	return true;
}
export function findCategoryByName(
	repos: Repositories,
	userId: string,
	name: string
): string | null {
	const n = name.trim().toLowerCase();
	if (!n) return null;
	const hit = repos.categories.listByUser(userId).find((c) => c.name.trim().toLowerCase() === n);
	return hit?.id ?? null;
}

/** Instantiate a shipped context preset (Motivation, Party, …) as a one-click category.
 *  Idempotent by name: clicking a preset again reuses the existing shelf instead of
 *  creating a duplicate. `created` is false when it was already there. */
export function createPresetCategory(
	repos: Repositories,
	userId: string,
	slug: string
): { id: string; created: boolean } | null {
	const preset = PRESET_BY_SLUG.get(slug);
	if (!preset) return null;
	const existing = findCategoryByName(repos, userId, preset.name);
	if (existing) return { id: existing, created: false };
	const res = createCategoryFromRules(repos, userId, {
		name: preset.name,
		color: presetColor(preset),
		rules: preset.rules.map(specToRow)
	});
	return res ? { id: res.id, created: true } : null;
}

/**
 * Create a custom category from a base mood plus an optional language filter —
 * the UI's lightweight quick form (this is how "Chill + Hindi" gets made). Rules
 * are AND-ed by the engine, so the caller re-runs analysis to populate it.
 */
export function createCustomCategory(
	repos: Repositories,
	userId: string,
	input: { name: string; mood: MoodDimension; language?: string | null }
): string {
	const rules: CategoryRuleInput[] = [{ field: 'mood', operator: 'equals', value: input.mood }];
	if (input.language && input.language.trim()) {
		rules.push({ field: 'language', operator: 'equals', value: input.language.trim() });
	}
	const res = createCategoryFromRules(repos, userId, {
		name: input.name,
		color: MOOD_BY_KEY[input.mood].color,
		rules
	});
	return res?.id ?? '';
}

/**
 * Accept every pending Review suggestion at once: flip each low-confidence `suggested` mood
 * assignment to `confirmed`. Only the engine's own guesses are touched — songs with no signal
 * stay unsorted (nothing to accept), and rejected picks are left rejected. Returns the count.
 */
export function acceptAllSuggestions(repos: Repositories, userId: string): number {
	const { dimById } = moodCategoryIndex(repos, userId);
	let accepted = 0;
	for (const a of repos.assignments.listByUser(userId)) {
		if (a.status === 'suggested' && dimById.has(a.categoryId)) {
			repos.assignments.setStatus(a.id, 'confirmed');
			accepted++;
		}
	}
	return accepted;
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
