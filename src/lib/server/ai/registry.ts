import type { InstalledModel, ModelStatus, RecommendedModel } from './types';

/**
 * Curated models we know work well for "read lyrics → mood JSON", shipped with the
 * app so it works offline. getRecommendedModels() tries a tiny anonymous manifest
 * first (to stay current) and falls back to this list — no personal data is sent.
 */
export const BUNDLED_RECOMMENDED: RecommendedModel[] = [
	{ name: 'llama3.2:3b', label: 'Llama 3.2 (3B)', sizeGb: 2.0, ramGb: 8, note: 'Great all-round default' },
	{ name: 'qwen2.5:3b', label: 'Qwen 2.5 (3B)', sizeGb: 1.9, ramGb: 8, note: 'Strong at following JSON' },
	{ name: 'llama3.2:1b', label: 'Llama 3.2 (1B)', sizeGb: 1.3, ramGb: 4, note: 'Lightest — for small machines' },
	{ name: 'phi3.5', label: 'Phi 3.5 (3.8B)', sizeGb: 2.2, ramGb: 8 }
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
export function classifyModel(name: string, capabilities: string[] = []): {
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
