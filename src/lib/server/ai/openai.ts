import { buildMoodPrompt, parseMoodResponse } from './prompt';
import type { AiLyricsInput, AiModel, AiMoodResult } from './types';

export interface OpenAiConfig {
	/** e.g. https://api.openai.com/v1 or https://openrouter.ai/api/v1 */
	baseUrl: string;
	apiKey: string;
	model: string;
}

function normalizeBase(baseUrl: string): string {
	return baseUrl.replace(/\/+$/, '');
}

export interface KeyValidation {
	ok: boolean;
	models?: string[];
	error?: string;
}

/**
 * Validate a BYO key by listing models (GET /models) — the cheapest authenticated
 * call. Returns the model ids so the UI can populate its picker. Never throws.
 */
export async function validateOpenAiKey(cfg: Omit<OpenAiConfig, 'model'>): Promise<KeyValidation> {
	try {
		const res = await fetch(`${normalizeBase(cfg.baseUrl)}/models`, {
			headers: { authorization: `Bearer ${cfg.apiKey}` }
		});
		if (res.status === 401 || res.status === 403) return { ok: false, error: 'Invalid API key.' };
		if (!res.ok) return { ok: false, error: `Provider returned ${res.status}.` };
		const data = (await res.json()) as { data?: { id: string }[] };
		const models = (data.data ?? []).map((m) => m.id).sort();
		return { ok: true, models };
	} catch {
		return { ok: false, error: 'Could not reach the provider. Check the base URL.' };
	}
}

/** An AiModel backed by any OpenAI-compatible chat-completions endpoint (BYO key). */
export function createOpenAiModel(cfg: OpenAiConfig): AiModel {
	return {
		id: `openai:${cfg.model}`,
		label: cfg.model,
		kind: 'openai-compatible',
		paid: true,
		async analyzeLyrics(input: AiLyricsInput): Promise<AiMoodResult> {
			const res = await fetch(`${normalizeBase(cfg.baseUrl)}/chat/completions`, {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					authorization: `Bearer ${cfg.apiKey}`
				},
				body: JSON.stringify({
					model: cfg.model,
					temperature: 0,
					response_format: { type: 'json_object' },
					messages: [{ role: 'user', content: buildMoodPrompt(input) }]
				})
			});
			if (!res.ok) throw new Error(`Cloud model → ${res.status}`);
			const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
			return parseMoodResponse(data.choices?.[0]?.message?.content ?? '');
		}
	};
}
