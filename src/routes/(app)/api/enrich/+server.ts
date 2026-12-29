import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { getRepositories } from '../../../../lib/server/db';
import { enrichLibrary } from '../../../../lib/server/enrich';
import { analyzeTrackIds } from '../../../../lib/server/mood/analyze';
import { getActiveModel } from '../../../../lib/server/ai/config';

/**
 * Streams enrichment progress as NDJSON: LRCLIB lyrics (+ Last.fm tags when a key is
 * stored) for tracks that still need them, then re-analyzes ONLY the tracks whose signals
 * just changed — never the whole library, so enriching a handful of songs can't wipe and
 * rebuild everything. Streamed (not a form action) because it runs over many tracks.
 */
export const POST: RequestHandler = ({ locals }) => {
	if (!locals.user) error(401);
	const userId = locals.user.id;
	const repos = getRepositories();
	const lastfmKey = repos.settings.get(userId, 'lastfm_api_key') || null;

	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();
			const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));
			try {
				let last = { done: 0, total: 0, lyricsFound: 0, tagsFound: 0 };
				const touched: string[] = [];
				for await (const p of enrichLibrary(repos, userId, { lastfmKey, touched })) {
					last = p;
					send({ phase: 'enrich', ...p });
				}
				// Re-score only the songs whose lyrics/tags changed (empty = nothing to do).
				if (touched.length > 0) {
					send({ phase: 'analyzing', count: touched.length });
					await analyzeTrackIds(repos, userId, touched, { model: getActiveModel(repos, userId) });
				}
				send({ phase: 'done', ...last });
			} catch (e) {
				send({ phase: 'error', error: e instanceof Error ? e.message : 'enrichment failed' });
			} finally {
				controller.close();
			}
		}
	});

	return new Response(stream, {
		headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' }
	});
};
