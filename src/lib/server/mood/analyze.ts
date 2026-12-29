import { MOODS, type MoodDimension } from '../../moods';
import type { Repositories } from '../db/repositories';
import type { Category, Rule, RuleField, Track } from '../db/schema';
import { collectEvidence } from './engine';
import { fuseMood, CONFIDENCE_THRESHOLD } from './fuse';
import { aiMoodReading } from '../ai/evidence';
import type { AiModel } from '../ai/types';
import type { MoodSignalContext } from './types';

export interface AnalyzeStats {
	scored: number;
	/** Mood assigned with confidence ≥ threshold (or a manual pick). */
	sorted: number;
	/** Top mood found but confidence below threshold → goes to Review. */
	needsReview: number;
	/** No signal had any opinion → Unsorted. */
	unsorted: number;
	ruleAssignments: number;
}

/** A rough estimate of a paid-model run, for the "costs money" confirmation. */
export interface AnalysisEstimate {
	/** Songs whose lyrics would be sent to the model (instrumentals/no-lyrics skipped). */
	songs: number;
	approxTokens: number;
}

/** How many songs a model would actually read (lyrics present, not instrumental). */
export function estimateAnalysis(repos: Repositories, userId: string): AnalysisEstimate {
	let songs = 0;
	for (const t of repos.tracks.listByUser(userId)) {
		const lyr = repos.lyrics.get(t.identityHash);
		if (lyr?.plainText && !lyr.instrumental) songs++;
	}
	// ~900 tokens/song (prompt + lyrics + JSON reply) — a deliberate over-estimate.
	return { songs, approxTokens: songs * 900 };
}

function extractTags(payload: unknown): string[] {
	if (payload && typeof payload === 'object' && 'tags' in payload) {
		const t = payload.tags;
		if (Array.isArray(t)) return t.filter((x): x is string => typeof x === 'string');
	}
	return [];
}

function buildContext(repos: Repositories, track: Track): MoodSignalContext {
	const tagSignal = repos.signals.listByTrack(track.id).find((s) => s.kind === 'crowd_tags');
	const lyrics = repos.lyrics.get(track.identityHash);
	return {
		track,
		tags: extractTags(tagSignal?.payload),
		lyrics: lyrics?.plainText ?? null,
		lyricsStatus: lyrics?.status ?? null,
		instrumental: lyrics?.instrumental ?? false
	};
}

function fieldValue(field: RuleField, track: Track, topMood: MoodDimension | null): string | null {
	switch (field) {
		case 'mood':
			return topMood;
		case 'language':
			return track.language;
		case 'genre':
			return track.genre;
		case 'artist':
			return track.artist;
	}
}

function ruleMatches(rule: Rule, track: Track, topMood: MoodDimension | null): boolean {
	const actual = fieldValue(rule.field, track, topMood);
	if (actual == null) return false;
	const a = actual.toLowerCase();
	const v = rule.value.toLowerCase();
	return rule.operator === 'equals' ? a === v : a.includes(v);
}

function describeRules(rules: Rule[]): string {
	return rules.map((r) => `${r.field} ${r.operator} ${r.value}`).join(' and ');
}

/**
 * Score the whole library and (re)build its category assignments.
 *
 * Precedence: a track's MANUAL mood pick always wins; otherwise the engine's fused
 * top mood is applied (confirmed when confident, else left as a suggestion for
 * Review); tracks with no signal at all stay Unsorted. Custom categories get a
 * rule assignment when ALL their rules match (that's how "Chill + Hindi" works).
 *
 * Idempotent: non-manual assignments are cleared first, then rebuilt, so re-running
 * converges and never clobbers the user's own choices.
 *
 * `model` is optional: when an AI model is active it reads the lyrics and adds a
 * strong extra signal. Async because AI calls are; with no model it's effectively
 * synchronous (awaits nothing) and produces the same result as before.
 */
export type AnalyzeScope = 'all' | 'new' | 'review';

export interface ScopedAnalyzeOptions {
	model?: AiModel | null;
	onProgress?: (done: number, total: number) => void;
	/** Checked before each track; when it returns true the run stops early (cancel). */
	isCancelled?: () => boolean;
}

function emptyStats(): AnalyzeStats {
	return { scored: 0, sorted: 0, needsReview: 0, unsorted: 0, ruleAssignments: 0 };
}

/** The user-tunable auto-sort confidence (Settings → how adventurous to auto-shelve).
 *  Stored 0..1; falls back to the 12-mood default. Higher = stricter = more in Review. */
export function getConfidenceThreshold(repos: Repositories, userId: string): number {
	const raw = repos.settings.get(userId, 'auto_sort_confidence');
	const v = raw === null ? NaN : Number(raw);
	return Number.isFinite(v) && v > 0 && v <= 1 ? v : CONFIDENCE_THRESHOLD;
}

/**
 * Score the whole library and (re)build its category assignments — a full rebuild that
 * clears non-manual assignments first. Thin wrapper over `analyzeScoped('all')`, kept for
 * existing callers (enrichment's re-analysis, the analyze job).
 *
 * `model` is optional: with an active model it reads the lyrics and adds a strong extra
 * signal; with none it's effectively synchronous and produces the same result as before.
 */
export function analyzeLibrary(
	repos: Repositories,
	userId: string,
	model?: AiModel | null,
	onProgress?: (done: number, total: number) => void
): Promise<AnalyzeStats> {
	return analyzeScoped(repos, userId, 'all', { model, onProgress });
}

/** The set of tracks a scope covers: everything / only unscored / only the Review pile. */
export function selectScopeTracks(
	repos: Repositories,
	userId: string,
	scope: AnalyzeScope
): Track[] {
	const all = repos.tracks.listByUser(userId);
	if (scope === 'all') return all;
	if (scope === 'new') {
		const scored = new Set(repos.moodScores.listByUser(userId).map((s) => s.trackId));
		return all.filter((t) => !scored.has(t.id));
	}
	// 'review': tracks not confidently sorted onto a mood shelf, excluding manual picks.
	const moodCatIds = new Set(
		[...repos.categories.moodCategoryMap(userId).values()].map((c) => c.id)
	);
	return all.filter((t) => {
		const moodAssign = repos.assignments
			.listByTrack(t.id)
			.find((a) => moodCatIds.has(a.categoryId));
		if (moodAssign?.source === 'manual') return false;
		return !moodAssign || moodAssign.status !== 'confirmed';
	});
}

/**
 * Re-analyze a SCOPE of the library. 'all' is a full rebuild (clears every non-manual
 * assignment first); 'new' and 'review' touch only their subset and clear each visited
 * track individually — so re-running the Review pile is fast and never disturbs songs that
 * are already confidently shelved. Cancellable between tracks via `opts.isCancelled`.
 */
export async function analyzeScoped(
	repos: Repositories,
	userId: string,
	scope: AnalyzeScope,
	opts: ScopedAnalyzeOptions = {}
): Promise<AnalyzeStats> {
	repos.categories.ensureDefaults(userId);
	if (scope === 'all') repos.assignments.clearGenerated(userId);

	const { moodCats, moodCatIds, rulesByCategory } = buildAnalyzeMaps(repos, userId);
	const tracks = selectScopeTracks(repos, userId, scope);
	const stats = emptyStats();

	let done = 0;
	for (const track of tracks) {
		if (opts.isCancelled?.()) break;
		if (scope !== 'all') repos.assignments.clearGeneratedForTrack(track.id);
		await analyzeOneTrack(
			repos,
			userId,
			track,
			moodCats,
			moodCatIds,
			rulesByCategory,
			opts.model,
			stats
		);
		opts.onProgress?.(++done, tracks.length);
	}

	return stats;
}

/**
 * Score a single track and (re)build its assignments. Shared by the full re-analysis and
 * the incremental new-songs pass. A manual mood pick always wins; otherwise the fused top
 * mood is applied (confirmed when confident, else a Review suggestion); no signal → Unsorted.
 */
async function analyzeOneTrack(
	repos: Repositories,
	userId: string,
	track: Track,
	moodCats: Map<MoodDimension, Category>,
	moodCatIds: Set<string>,
	rulesByCategory: Map<string, Rule[]>,
	model: AiModel | null | undefined,
	stats: AnalyzeStats
): Promise<void> {
	const ctx = buildContext(repos, track);
	const evidence = collectEvidence(ctx);
	if (model) {
		const reading = await aiMoodReading(model, ctx);
		evidence.push(...reading.evidence);
		// Store the two overall axes (null when no AI read happened) for custom categories.
		if (reading.valence !== null || reading.energy !== null) {
			repos.trackMetrics.set(userId, track.id, {
				valence: reading.valence,
				energy: reading.energy
			});
		}
	}
	const fused = fuseMood(evidence);

	repos.moodScores.setForTrack(
		userId,
		track.id,
		MOODS.map((m) => ({
			dimension: m.key,
			score: fused.scores[m.key],
			confidence: fused.confidence,
			rationale: fused.rationale,
			contributingSignals: fused.contributing,
			model: model?.id ?? null
		}))
	);
	stats.scored++;

	assignTrack(
		repos,
		userId,
		track,
		fused.top,
		fused.confidence,
		fused.rationale,
		moodCats,
		moodCatIds,
		rulesByCategory,
		stats
	);
}

/**
 * Apply a computed mood (top dimension + confidence + rationale) to a track's shelves: a
 * manual pick always wins; otherwise the mood category (confirmed when confident, else a
 * Review suggestion); plus any custom-category rules that match. Callers must have cleared
 * the track's prior generated assignments first (globally, or per-track in scoped runs).
 */
function assignTrack(
	repos: Repositories,
	userId: string,
	track: Track,
	top: MoodDimension | null,
	confidence: number,
	rationale: string,
	moodCats: Map<MoodDimension, Category>,
	moodCatIds: Set<string>,
	rulesByCategory: Map<string, Rule[]>,
	stats: AnalyzeStats
): void {
	// Mood assignment — manual pick (survives clearGenerated) wins over the engine.
	const hasManualMood = repos.assignments
		.listByTrack(track.id)
		.some((a) => a.source === 'manual' && moodCatIds.has(a.categoryId));

	if (hasManualMood) {
		stats.sorted++;
	} else if (top) {
		const cat = moodCats.get(top);
		if (cat) {
			const confident = confidence >= getConfidenceThreshold(repos, userId);
			repos.assignments.upsert(userId, {
				trackId: track.id,
				categoryId: cat.id,
				source: 'signal',
				confidence,
				reason: rationale,
				status: confident ? 'confirmed' : 'suggested'
			});
			if (confident) stats.sorted++;
			else stats.needsReview++;
		}
	} else {
		stats.unsorted++;
	}

	// Custom categories: assign when every rule matches.
	for (const [categoryId, catRules] of rulesByCategory) {
		if (catRules.every((r) => ruleMatches(r, track, top))) {
			repos.assignments.upsert(userId, {
				trackId: track.id,
				categoryId,
				source: 'rule',
				confidence: null,
				reason: describeRules(catRules),
				status: 'confirmed'
			});
			stats.ruleAssignments++;
		}
	}
}

/**
 * Re-analyze a specific set of tracks by id — used after enrichment to re-score ONLY the
 * songs whose lyrics/tags just changed, never the whole library. Clears each track's
 * generated assignment first (so a changed mood doesn't leave it double-shelved); manual
 * picks survive. No global clear, so the rest of the library is untouched.
 */
export async function analyzeTrackIds(
	repos: Repositories,
	userId: string,
	trackIds: string[],
	opts: ScopedAnalyzeOptions = {}
): Promise<AnalyzeStats> {
	const ids = [...new Set(trackIds)];
	const stats = emptyStats();
	if (ids.length === 0) return stats;

	repos.categories.ensureDefaults(userId);
	const { moodCats, moodCatIds, rulesByCategory } = buildAnalyzeMaps(repos, userId);
	const byId = new Map(repos.tracks.listByUser(userId).map((t) => [t.id, t]));

	let done = 0;
	for (const id of ids) {
		if (opts.isCancelled?.()) break;
		const track = byId.get(id);
		if (!track) continue;
		repos.assignments.clearGeneratedForTrack(id);
		await analyzeOneTrack(
			repos,
			userId,
			track,
			moodCats,
			moodCatIds,
			rulesByCategory,
			opts.model,
			stats
		);
		opts.onProgress?.(++done, ids.length);
	}
	return stats;
}

/**
 * Build the per-user maps the analyzer needs: dimension→category, the set of mood
 * category ids, and rules grouped by custom category.
 */
function buildAnalyzeMaps(repos: Repositories, userId: string) {
	const moodCats = repos.categories.moodCategoryMap(userId);
	const moodCatIds = new Set([...moodCats.values()].map((c) => c.id));
	const rulesByCategory = new Map<string, Rule[]>();
	for (const r of repos.rules.listByUser(userId)) {
		const list = rulesByCategory.get(r.categoryId) ?? [];
		list.push(r);
		rulesByCategory.set(r.categoryId, list);
	}
	return { moodCats, moodCatIds, rulesByCategory };
}

/**
 * Incrementally analyze only the tracks that have no mood scores yet — the new-songs
 * inbox. Does NOT clear existing assignments, so sorting new arrivals never disturbs
 * what's already shelved. Thin wrapper over `analyzeScoped('new')`.
 */
export function analyzeNewTracks(
	repos: Repositories,
	userId: string,
	model?: AiModel | null
): Promise<AnalyzeStats> {
	return analyzeScoped(repos, userId, 'new', { model });
}

/**
 * Rebuild every assignment from the ALREADY-stored mood scores — no signal recompute, no
 * AI, no cost, effectively instant. Restores/refreshes shelves after an interrupted run or
 * a rules/threshold change. Manual picks are preserved (cleared assignments exclude them).
 */
export function reshelveFromScores(repos: Repositories, userId: string): AnalyzeStats {
	repos.categories.ensureDefaults(userId);
	repos.assignments.clearGenerated(userId);
	const { moodCats, moodCatIds, rulesByCategory } = buildAnalyzeMaps(repos, userId);
	const stats = emptyStats();
	for (const track of repos.tracks.listByUser(userId)) {
		const scores = repos.moodScores.listByTrack(track.id);
		let top: MoodDimension | null = null;
		let best = 0;
		let confidence = 0;
		let rationale = '';
		for (const s of scores) {
			if (s.score > best) {
				best = s.score;
				top = s.dimension;
			}
			confidence = s.confidence;
			rationale = s.rationale ?? '';
		}
		if (scores.length > 0) stats.scored++;
		assignTrack(
			repos,
			userId,
			track,
			top,
			confidence,
			rationale,
			moodCats,
			moodCatIds,
			rulesByCategory,
			stats
		);
	}
	return stats;
}

/**
 * Re-evaluate custom-category rules against the ALREADY-computed mood scores and add
 * matching assignments. Cheap and side-effect-light: no engine run, no AI, no cost —
 * used when the user creates a new category so it fills immediately without a paid
 * re-analysis. A track's top mood is read from its stored mood_scores.
 */
export function applyCustomRules(repos: Repositories, userId: string): number {
	const rulesByCategory = new Map<string, Rule[]>();
	for (const r of repos.rules.listByUser(userId)) {
		const list = rulesByCategory.get(r.categoryId) ?? [];
		list.push(r);
		rulesByCategory.set(r.categoryId, list);
	}
	if (rulesByCategory.size === 0) return 0;

	let applied = 0;
	for (const track of repos.tracks.listByUser(userId)) {
		// Top mood = highest-scoring dimension in the stored scores (null if none > 0).
		let top: MoodDimension | null = null;
		let best = 0;
		for (const s of repos.moodScores.listByTrack(track.id)) {
			if (s.score > best) {
				best = s.score;
				top = s.dimension;
			}
		}
		for (const [categoryId, catRules] of rulesByCategory) {
			if (catRules.every((r) => ruleMatches(r, track, top))) {
				repos.assignments.upsert(userId, {
					trackId: track.id,
					categoryId,
					source: 'rule',
					confidence: null,
					reason: describeRules(catRules),
					status: 'confirmed'
				});
				applied++;
			}
		}
	}
	return applied;
}
