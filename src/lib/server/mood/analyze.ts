import { MOODS, type MoodDimension } from '../../moods';
import type { Repositories } from '../db/repositories';
import type { Category, Rule, RuleField, RuleOperator, Track } from '../db/schema';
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

/**
 * Everything a rule can test about one track: its metadata, the engine's single top mood,
 * the full per-dimension mood vector (for SECONDARY-mood rules), and the two AI axes. Built
 * once per track so a category's rules evaluate against stored depth, not just the winner.
 */
export interface RuleEvalContext {
	track: Track;
	topMood: MoodDimension | null;
	scores: Partial<Record<MoodDimension, number>>;
	valence: number | null;
	energy: number | null;
}

function stringField(field: RuleField, ctx: RuleEvalContext): string | null {
	switch (field) {
		case 'mood':
			return ctx.topMood;
		case 'language':
			return ctx.track.language;
		case 'genre':
			return ctx.track.genre;
		case 'artist':
			return ctx.track.artist;
		default:
			return null;
	}
}

/** actual vs threshold under a numeric operator; unknown/non-finite inputs never match. */
function compareNum(actual: number, operator: RuleOperator, threshold: number): boolean {
	if (!Number.isFinite(threshold) || !Number.isFinite(actual)) return false;
	return operator === 'lte' ? actual <= threshold : actual >= threshold;
}

/** Parse a `mood_score` rule value of the form `"<dimension>:<number>"`. */
function parseMoodScoreValue(value: string): { dim: MoodDimension; threshold: number } | null {
	const idx = value.lastIndexOf(':');
	if (idx < 0) return null;
	const dim = value.slice(0, idx) as MoodDimension;
	const threshold = Number(value.slice(idx + 1));
	return Number.isFinite(threshold) ? { dim, threshold } : null;
}

function ruleMatches(rule: Rule, ctx: RuleEvalContext): boolean {
	switch (rule.field) {
		case 'mood':
		case 'language':
		case 'genre':
		case 'artist': {
			const actual = stringField(rule.field, ctx);
			if (actual == null) return false;
			const a = actual.toLowerCase();
			const v = rule.value.toLowerCase();
			return rule.operator === 'equals' ? a === v : a.includes(v);
		}
		case 'mood_score': {
			const parsed = parseMoodScoreValue(rule.value);
			if (!parsed) return false;
			return compareNum(ctx.scores[parsed.dim] ?? 0, rule.operator, parsed.threshold);
		}
		case 'valence':
			return ctx.valence != null && compareNum(ctx.valence, rule.operator, Number(rule.value));
		case 'energy':
			return ctx.energy != null && compareNum(ctx.energy, rule.operator, Number(rule.value));
	}
}

const OP_SYMBOL: Record<RuleOperator, string> = {
	equals: 'is',
	contains: 'contains',
	gte: '≥',
	lte: '≤'
};

/** A short human sentence for one rule, used as the assignment's "why". */
function describeRule(r: Rule): string {
	if (r.field === 'mood_score') {
		const parsed = parseMoodScoreValue(r.value);
		return parsed
			? `${parsed.dim} ${OP_SYMBOL[r.operator]} ${parsed.threshold}`
			: `mood score ${r.value}`;
	}
	if (r.field === 'valence' || r.field === 'energy') {
		return `${r.field} ${OP_SYMBOL[r.operator]} ${r.value}`;
	}
	return `${r.field} ${OP_SYMBOL[r.operator]} ${r.value}`;
}

function describeRules(rules: Rule[]): string {
	return rules.map(describeRule).join(' and ');
}

/** Build the per-track rule context from an already-computed mood vector + axes. */
function makeContext(
	track: Track,
	topMood: MoodDimension | null,
	scores: Partial<Record<MoodDimension, number>>,
	valence: number | null,
	energy: number | null
): RuleEvalContext {
	return { track, topMood, scores, valence, energy };
}

/** Read a track's stored mood vector + axes into a rule context (for AI-free rebuilds). */
function contextFromStored(
	repos: Repositories,
	track: Track
): { ctx: RuleEvalContext; top: MoodDimension | null; confidence: number; rationale: string; scored: boolean } {
	const scores: Partial<Record<MoodDimension, number>> = {};
	let top: MoodDimension | null = null;
	let best = 0;
	let confidence = 0;
	let rationale = '';
	const rows = repos.moodScores.listByTrack(track.id);
	for (const s of rows) {
		scores[s.dimension] = s.score;
		if (s.score > best) {
			best = s.score;
			top = s.dimension;
		}
		confidence = s.confidence;
		rationale = s.rationale ?? '';
	}
	const metrics = repos.trackMetrics.get(track.id);
	return {
		ctx: makeContext(track, top, scores, metrics?.valence ?? null, metrics?.energy ?? null),
		top,
		confidence,
		rationale,
		scored: rows.length > 0
	};
}

/** Apply every custom category's rules to a track context, upserting on an all-rules match. */
function applyRulesToContext(
	repos: Repositories,
	userId: string,
	ctx: RuleEvalContext,
	rulesByCategory: Map<string, Rule[]>,
	onApplied?: () => void
): void {
	for (const [categoryId, catRules] of rulesByCategory) {
		if (catRules.length > 0 && catRules.every((r) => ruleMatches(r, ctx))) {
			repos.assignments.upsert(userId, {
				trackId: ctx.track.id,
				categoryId,
				source: 'rule',
				confidence: null,
				reason: describeRules(catRules),
				status: 'confirmed'
			});
			onApplied?.();
		}
	}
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
	let valence: number | null = null;
	let energy: number | null = null;
	if (model) {
		const reading = await aiMoodReading(model, ctx);
		evidence.push(...reading.evidence);
		valence = reading.valence;
		energy = reading.energy;
		// Store the two overall axes (null when no AI read happened) for custom categories.
		if (valence !== null || energy !== null) {
			repos.trackMetrics.set(userId, track.id, { valence, energy });
		}
	}
	// No fresh AI read this pass? Fall back to any previously-stored axes so valence/energy
	// rules keep matching across AI-free rebuilds.
	if (valence === null && energy === null) {
		const prior = repos.trackMetrics.get(track.id);
		valence = prior?.valence ?? null;
		energy = prior?.energy ?? null;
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
		makeContext(track, fused.top, fused.scores, valence, energy),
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
	ctx: RuleEvalContext,
	confidence: number,
	rationale: string,
	moodCats: Map<MoodDimension, Category>,
	moodCatIds: Set<string>,
	rulesByCategory: Map<string, Rule[]>,
	stats: AnalyzeStats
): void {
	const track = ctx.track;
	const top = ctx.topMood;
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

	// Custom categories: assign when every rule matches (reads the full mood vector + axes).
	applyRulesToContext(repos, userId, ctx, rulesByCategory, () => {
		stats.ruleAssignments++;
	});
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
		const { ctx, confidence, rationale, scored } = contextFromStored(repos, track);
		if (scored) stats.scored++;
		assignTrack(
			repos,
			userId,
			ctx,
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
		const { ctx } = contextFromStored(repos, track);
		applyRulesToContext(repos, userId, ctx, rulesByCategory, () => {
			applied++;
		});
	}
	return applied;
}
