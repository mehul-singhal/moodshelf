import { buildMoodPrompt, parseMoodResponse } from './prompt';
import type { AiLyricsInput, AiModel, AiMoodResult } from './types';

export const OLLAMA_HOST = process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434';

export interface OllamaStatus {
	running: boolean;
	version?: string;
}

export interface OllamaModelInfo {
	name: string;
	sizeBytes: number;
}

export interface PullProgress {
	status: string;
	total?: number;
	completed?: number;
	/** 0..100 when total/completed are known. */
	percent?: number;
}

async function fetchJson(path: string, init?: RequestInit, timeoutMs = 4000): Promise<unknown> {
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), timeoutMs);
	try {
		const res = await fetch(`${OLLAMA_HOST}${path}`, { ...init, signal: ctrl.signal });
		if (!res.ok) throw new Error(`Ollama ${path} → ${res.status}`);
		return await res.json();
	} finally {
		clearTimeout(timer);
	}
}

/** Is the local daemon up? Never throws — returns running:false instead. */
export async function getOllamaStatus(): Promise<OllamaStatus> {
	try {
		const v = (await fetchJson('/api/version', undefined, 1500)) as { version?: string };
		return { running: true, version: v.version };
	} catch {
		return { running: false };
	}
}

export async function listOllamaModels(): Promise<OllamaModelInfo[]> {
	try {
		const data = (await fetchJson('/api/tags')) as { models?: { name: string; size: number }[] };
		return (data.models ?? []).map((m) => ({ name: m.name, sizeBytes: m.size }));
	} catch {
		return [];
	}
}

/** The model's declared capabilities (e.g. "completion", "embedding", "vision"). */
export async function showModelCapabilities(name: string): Promise<string[]> {
	try {
		const data = (await fetchJson('/api/show', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ model: name })
		})) as { capabilities?: string[] };
		return data.capabilities ?? [];
	} catch {
		return [];
	}
}

/** Stream download progress for a model pull. Yields until the pull completes or errors. */
export async function* pullOllamaModel(name: string): AsyncGenerator<PullProgress> {
	const res = await fetch(`${OLLAMA_HOST}/api/pull`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ model: name, stream: true })
	});
	if (!res.ok || !res.body) throw new Error(`Ollama pull → ${res.status}`);

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			if (!line.trim()) continue;
			const obj = JSON.parse(line) as { status?: string; total?: number; completed?: number };
			const percent =
				obj.total && obj.completed ? Math.round((obj.completed / obj.total) * 100) : undefined;
			yield { status: obj.status ?? '', total: obj.total, completed: obj.completed, percent };
		}
	}
}

/** An AiModel backed by a local Ollama model via /api/generate (JSON mode). */
export function createOllamaModel(name: string): AiModel {
	return {
		id: `ollama:${name}`,
		label: name,
		kind: 'ollama',
		paid: false,
		async analyzeLyrics(input: AiLyricsInput): Promise<AiMoodResult> {
			const data = (await fetchJson(
				'/api/generate',
				{
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						model: name,
						prompt: buildMoodPrompt(input),
						format: 'json',
						stream: false,
						options: { temperature: 0 }
					})
				},
				60_000
			)) as { response?: string };
			return parseMoodResponse(data.response ?? '');
		}
	};
}
