import type { Repositories } from '../db/repositories';
import { getOllamaStatus, listOllamaModels, showModelCapabilities } from './ollama';
import { classifyInstalled, getRecommendedModels } from './registry';
import { getAiConfig } from './config';
import type { AiConfig, InstalledModel, RecommendedModel } from './types';

export interface AiOverview {
	/** Config with the API key stripped — never send the key to the browser. */
	config: Omit<AiConfig, 'apiKey'>;
	ollama: { running: boolean; version?: string };
	installed: InstalledModel[];
	recommended: RecommendedModel[];
	activeLabel: string | null;
	platform: NodeJS.Platform;
	hasApiKey: boolean;
	maskedKey: string | null;
}

function maskKey(key: string): string {
	return key.length <= 8 ? '••••' : `${key.slice(0, 3)}…${key.slice(-4)}`;
}

/** Everything the Settings → Local AI panel needs, in one call (does the live Ollama checks). */
export async function getAiOverview(repos: Repositories, userId: string): Promise<AiOverview> {
	const full = getAiConfig(repos, userId);
	const ollama = await getOllamaStatus();

	let installed: InstalledModel[] = [];
	if (ollama.running) {
		const models = await listOllamaModels();
		const withCaps = await Promise.all(
			models.map(async (m) => ({ ...m, capabilities: await showModelCapabilities(m.name) }))
		);
		installed = classifyInstalled(withCaps);
	}

	const recommended = await getRecommendedModels();
	const activeLabel =
		full.mode === 'local'
			? (full.ollamaModel ?? null)
			: full.mode === 'cloud'
				? (full.cloudModel ?? null)
				: null;

	const { apiKey, ...safeConfig } = full;
	return {
		config: safeConfig,
		ollama,
		installed,
		recommended,
		activeLabel,
		platform: process.platform,
		hasApiKey: Boolean(apiKey),
		maskedKey: apiKey ? maskKey(apiKey) : null
	};
}
