import type { Repositories } from '../db/repositories';
import { createOllamaModel } from './ollama';
import { createOpenAiModel } from './openai';
import type { AiConfig, AiModel } from './types';

const KEY = 'ai_config';

/**
 * AI configuration lives in the per-user settings table. In local single-user mode the
 * BYO API key is stored here too (the DB file is local and gitignored). When this grows
 * into a hosted build, this is the one place to swap in an encrypted Secrets store —
 * nothing else reads the key.
 */
export function getAiConfig(repos: Repositories, userId: string): AiConfig {
	const raw = repos.settings.get(userId, KEY);
	if (!raw) return { mode: 'off' };
	try {
		return JSON.parse(raw) as AiConfig;
	} catch {
		return { mode: 'off' };
	}
}

export function setAiConfig(repos: Repositories, userId: string, config: AiConfig): void {
	repos.settings.set(userId, KEY, JSON.stringify(config));
}

/** Build the live model from config, or null when AI is off / not fully configured. */
export function getActiveModel(repos: Repositories, userId: string): AiModel | null {
	const c = getAiConfig(repos, userId);
	if (c.mode === 'local' && c.ollamaModel) return createOllamaModel(c.ollamaModel);
	if (c.mode === 'cloud' && c.baseUrl && c.apiKey && c.cloudModel) {
		return createOpenAiModel({ baseUrl: c.baseUrl, apiKey: c.apiKey, model: c.cloudModel });
	}
	return null;
}
