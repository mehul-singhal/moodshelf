import type { InstalledModel, ModelStatus, RecommendedModel } from './types';

/**
 * Curated models we know work well for "read lyrics → mood JSON", shipped with the
 * app so it works offline. getRecommendedModels() tries a tiny anonymous manifest
 * first (to stay current) and falls back to this list — no personal data is sent.
 *
 * Ordered best starting-point first. Each carries a plain-language `why` so the user
 * can trade quality against disk space and RAM, and exactly one is the `default`.
 * The sweet spot is ~3B: in our own testing a 3B model reads mood accurately and
 * agrees with the crowd tags, while a 1B model collapses most songs to one mood and
 * only survives because the other signals outvote it.
 */
export const BUNDLED_RECOMMENDED: RecommendedModel[] = [
	{
		name: 'llama3.2:3b',
		label: 'Llama 3.2 (3B)',
		sizeGb: 2.0,
		ramGb: 8,
		tier: 'Recommended',
		why: 'Best balance we tested — reads mood accurately and agrees with crowd tags, yet runs on most laptops. Start here.',
		default: true
	},
	{
		name: 'qwen2.5:3b',
		label: 'Qwen 2.5 (3B)',
		sizeGb: 1.9,
		ramGb: 8,
		tier: 'Also great',
		why: 'Same size as the default and the most reliable at returning clean JSON — a good switch if Llama ever misbehaves.'
	},
	{
		name: 'llama3.1:8b',
		label: 'Llama 3.1 (8B)',
		sizeGb: 4.7,
		ramGb: 16,
		tier: 'Best quality',
		why: 'Sharper on subtle or mixed-mood lyrics. Pick it only if you have ~16 GB RAM and the disk space — overkill for most libraries.'
	},
	{
		name: 'phi3.5',
		label: 'Phi 3.5 (3.8B)',
		sizeGb: 2.2,
		ramGb: 8,
		tier: 'Also great',
		why: 'Slightly larger than the default with strong reasoning for its size — a solid alternative in the same RAM class.'
	},
	{
		name: 'llama3.2:1b',
		label: 'Llama 3.2 (1B)',
		sizeGb: 1.3,
		ramGb: 4,
		tier: 'Lightweight',
		why: 'Smallest and fastest, runs in ~4 GB RAM — but its mood scores are weak alone, so only choose it on a low-memory machine.'
	}
];

const RECOMMENDED_BASE_NAMES = new Set(BUNDLED_RECOMMENDED.map((m) => baseName(m.name)));

const MANIFEST_URL =
	process.env.MOODSHELF_MODELS_URL ??
	'https://raw.githubusercontent.com/mehul-singhal/moodshelf/main/ai-models.json';

/** Strip the tag so "llama3.2:3b" and "llama3.2:latest" compare equal. */
function baseName(name: string): string {
	return name.split(':')[0].toLowerCase();
}

/**
 * Decide whether a model can do our job. An embedding- or vision-only model
 * physically can't generate the JSON we need; known-good families are "recommended";
 * everything else is "usable, unverified". Name heuristics + Ollama's reported
 * capabilities together, so we never need to spend a test inference.
 */
export function classifyModel(
	name: string,
	capabilities: string[] = []
): {
	status: ModelStatus;
	reason?: string;
} {
	const n = name.toLowerCase();
	const caps = capabilities.map((c) => c.toLowerCase());

	const canGenerate = caps.length === 0 || caps.includes('completion') || caps.includes('insert');
	const embeddingOnly = caps.includes('embedding') && !caps.includes('completion');

	if (embeddingOnly || /(embed|bge-|gte-|e5-|nomic-embed|minilm)/.test(n)) {
		return { status: 'unusable', reason: 'Embedding model — can’t generate text.' };
	}
	if (!canGenerate && (caps.includes('vision') || /(clip|-vl\b|llava)/.test(n))) {
		return { status: 'unusable', reason: 'Vision-only model.' };
	}
	if (RECOMMENDED_BASE_NAMES.has(baseName(name))) return { status: 'recommended' };
	return { status: 'usable' };
}

/** Classify a list of installed models (capabilities looked up by the caller). */
export function classifyInstalled(
	models: { name: string; sizeBytes: number; capabilities?: string[] }[]
): InstalledModel[] {
	return models.map((m) => {
		const { status, reason } = classifyModel(m.name, m.capabilities ?? []);
		return { name: m.name, sizeBytes: m.sizeBytes, status, reason };
	});
}

/** Current recommended models: anonymous manifest if reachable, else the bundled list. */
export async function getRecommendedModels(): Promise<RecommendedModel[]> {
	try {
		const ctrl = new AbortController();
		const timer = setTimeout(() => ctrl.abort(), 2000);
		const res = await fetch(MANIFEST_URL, { signal: ctrl.signal });
		clearTimeout(timer);
		if (!res.ok) return BUNDLED_RECOMMENDED;
		const data = (await res.json()) as { models?: RecommendedModel[] };
		return Array.isArray(data.models) && data.models.length > 0 ? data.models : BUNDLED_RECOMMENDED;
	} catch {
		return BUNDLED_RECOMMENDED;
	}
}
