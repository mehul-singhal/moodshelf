import type { Repositories } from './db/repositories';
import { fetchLrclibLyrics } from './lyrics/lrclib';
import { fetchLastfmTags } from './tags/lastfm';

export interface EnrichProgress {
	done: number;
	total: number;
	lyricsFound: number;
	tagsFound: number;
}

export interface EnrichOptions {
	/** When set, also fetch Last.fm crowd tags. Without it, only LRCLIB lyrics are fetched. */
	lastfmKey?: string | null;
	/** Cap how many tracks to process this run (the rest stay for a later run). */
	limit?: number;
	/** Process this many tracks in parallel — kept small to be polite to the APIs. */
	concurrency?: number;
	/** Pause between batches (ms) so sustained runs don't trip the lyrics host's rate
	 *  limiter. Without this, large libraries get throttled and tracks are silently
	 *  deferred (they retry on the next run, but the first pass looks falsely complete). */
	delayMs?: number;
	/** Ids of tracks whose signals actually changed this run are pushed here, so the caller
	 *  re-analyzes ONLY those — never the whole library. */
	touched?: string[];
}

/**
 * Enrich the library with external signals, resumably and politely:
 *  - LRCLIB lyrics (free, no key) for any track without cached lyrics;
 *  - Last.fm crowd tags (needs the user's key) for any track without a tags signal.
 * Already-enriched tracks are skipped, so this can be run repeatedly to top up — and
 * re-running after a new sync only touches the new arrivals. Yields progress per batch
 * so the UI can show a live bar. The caller re-analyzes afterwards.
 */
export async function* enrichLibrary(
	repos: Repositories,
	userId: string,
	opts: EnrichOptions = {}
): AsyncGenerator<EnrichProgress> {
	const concurrency = Math.max(1, Math.min(opts.concurrency ?? 2, 8));
	const delayMs = Math.max(0, opts.delayMs ?? 200);
	const withTags = !!opts.lastfmKey;

	// Which tracks still need work? (missing lyrics, or missing tags when a key is set)
	const candidates = repos.tracks.listByUser(userId).filter((t) => {
		const needLyrics = !repos.lyrics.get(t.identityHash);
		const needTags =
			withTags && !repos.signals.listByTrack(t.id).some((s) => s.kind === 'crowd_tags');
		return needLyrics || needTags;
	});
	const queue = opts.limit ? candidates.slice(0, opts.limit) : candidates;

	const progress: EnrichProgress = { done: 0, total: queue.length, lyricsFound: 0, tagsFound: 0 };
	if (queue.length === 0) {
		yield progress;
		return;
	}

	for (let i = 0; i < queue.length; i += concurrency) {
		const batch = queue.slice(i, i + concurrency);
		await Promise.all(
			batch.map(async (track) => {
				let changed = false;
				// Lyrics (skip if already cached).
				if (!repos.lyrics.get(track.identityHash)) {
					const r = await fetchLrclibLyrics({
						title: track.title,
						artist: track.artist,
						album: track.album,
						durationSec: track.durationSec
					});
					if (r) {
						const status = r.instrumental ? 'instrumental' : r.plainText ? 'found' : 'not_found';
						repos.lyrics.upsert({
							identityHash: track.identityHash,
							source: 'lrclib',
							status,
							plainText: r.plainText,
							hasSynced: false,
							instrumental: r.instrumental
						});
						if (status === 'found') progress.lyricsFound++;
						changed = true;
					}
				}
				// Tags (skip if already present).
				if (withTags && !repos.signals.listByTrack(track.id).some((s) => s.kind === 'crowd_tags')) {
					const tags = await fetchLastfmTags({
						artist: track.artist,
						title: track.title,
						apiKey: opts.lastfmKey as string
					});
					if (tags.length > 0) {
						repos.signals.upsert(userId, {
							trackId: track.id,
							kind: 'crowd_tags',
							payload: { tags }
						});
						progress.tagsFound++;
						changed = true;
					}
				}
				if (changed) opts.touched?.push(track.id);
			})
		);
		progress.done = Math.min(i + concurrency, queue.length);
		yield progress;
		if (delayMs > 0 && i + concurrency < queue.length) {
			await new Promise((r) => setTimeout(r, delayMs));
		}
	}
}

/** How many tracks still need enrichment — for the "Enrich N songs" button. */
export function enrichableCount(repos: Repositories, userId: string, withTags: boolean): number {
	return repos.tracks.listByUser(userId).filter((t) => {
		const needLyrics = !repos.lyrics.get(t.identityHash);
		const needTags =
			withTags && !repos.signals.listByTrack(t.id).some((s) => s.kind === 'crowd_tags');
		return needLyrics || needTags;
	}).length;
}
