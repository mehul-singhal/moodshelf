/**
 * LRCLIB (https://lrclib.net) — a free, key-less lyrics database. We send only the
 * track's public metadata (title/artist/album/duration), never anything about the user,
 * and identify the app with a generic User-Agent per LRCLIB's etiquette. Best-effort:
 * any failure returns null so enrichment degrades gracefully.
 */

const BASE = 'https://lrclib.net/api/get';
const USER_AGENT = 'Moodshelf/0.1 (https://github.com/mehul-singhal/moodshelf)';

export interface LyricsResult {
	plainText: string | null;
	instrumental: boolean;
}

interface LrclibResponse {
	instrumental?: boolean;
	plainLyrics?: string | null;
	syncedLyrics?: string | null;
}

export interface LyricsQuery {
	title: string;
	artist: string;
	album?: string | null;
	durationSec?: number | null;
}

export async function fetchLrclibLyrics(
	q: LyricsQuery,
	timeoutMs = 8000
): Promise<LyricsResult | null> {
	const params = new URLSearchParams({ track_name: q.title, artist_name: q.artist });
	if (q.album) params.set('album_name', q.album);
	if (q.durationSec && q.durationSec > 0) params.set('duration', String(Math.round(q.durationSec)));

	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), timeoutMs);
	try {
		const res = await fetch(`${BASE}?${params.toString()}`, {
			headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
			signal: ctrl.signal
		});
		if (res.status === 404) return { plainText: null, instrumental: false };
		if (!res.ok) return null;
		const data = (await res.json()) as LrclibResponse;
		if (data.instrumental) return { plainText: null, instrumental: true };
		const text = (data.plainLyrics ?? '').trim();
		return { plainText: text || null, instrumental: false };
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}
