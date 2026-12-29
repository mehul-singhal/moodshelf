/**
 * Last.fm track.getTopTags — how listeners crowd-labeled a track. Needs the user's own
 * free API key (stored in settings, never shipped). We send only artist/title + the key,
 * never anything about the user. Best-effort: failures return [].
 */

const BASE = 'https://ws.audioscrobbler.com/2.0/';

interface LastfmTag {
	name?: string;
	count?: number;
}
interface LastfmResponse {
	toptags?: { tag?: LastfmTag[] };
	error?: number;
}

/** Keep the strongest, most-agreed tags (count-weighted), lowercased, capped. */
export function parseLastfmTags(data: LastfmResponse, max = 8): string[] {
	const tags = data.toptags?.tag;
	if (!Array.isArray(tags)) return [];
	return tags
		.filter((t) => typeof t.name === 'string' && (t.count ?? 0) > 0)
		.sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
		.slice(0, max)
		.map((t) => (t.name as string).toLowerCase().trim());
}

export interface TagQuery {
	artist: string;
	title: string;
	apiKey: string;
}

export async function fetchLastfmTags(q: TagQuery, timeoutMs = 8000): Promise<string[]> {
	const params = new URLSearchParams({
		method: 'track.gettoptags',
		artist: q.artist,
		track: q.title,
		api_key: q.apiKey,
		format: 'json',
		autocorrect: '1'
	});
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), timeoutMs);
	try {
		const res = await fetch(`${BASE}?${params.toString()}`, {
			headers: { accept: 'application/json' },
			signal: ctrl.signal
		});
		if (!res.ok) return [];
		const data = (await res.json()) as LastfmResponse;
		if (data.error) return [];
		return parseLastfmTags(data);
	} catch {
		return [];
	} finally {
		clearTimeout(timer);
	}
}

/** Validate a Last.fm API key with a tiny known-good request. */
export async function validateLastfmKey(apiKey: string): Promise<{ ok: boolean; error?: string }> {
	const params = new URLSearchParams({
		method: 'track.gettoptags',
		artist: 'Daft Punk',
		track: 'Get Lucky',
		api_key: apiKey,
		format: 'json'
	});
	try {
		const res = await fetch(`${BASE}?${params.toString()}`, {
			headers: { accept: 'application/json' }
		});
		const data = (await res.json()) as LastfmResponse & { message?: string };
		if (data.error) return { ok: false, error: data.message ?? 'Invalid API key.' };
		return { ok: true };
	} catch {
		return { ok: false, error: 'Could not reach Last.fm.' };
	}
}
