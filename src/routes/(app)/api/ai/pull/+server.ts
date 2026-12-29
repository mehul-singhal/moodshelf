import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { pullOllamaModel } from '../../../../../lib/server/ai/ollama';

/**
 * Streams model-download progress as NDJSON (one JSON object per line). The client
 * reads the stream and updates a progress bar. Kept as an endpoint (not a form action)
 * precisely because it needs to stream rather than return once.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) error(401);
	const body = (await request.json()) as { model?: unknown };
	const model = typeof body.model === 'string' ? body.model : '';
	if (!model) error(400, 'Model name required');

	const stream = new ReadableStream({
		async start(controller) {
			const encoder = new TextEncoder();
			try {
				for await (const progress of pullOllamaModel(model)) {
					controller.enqueue(encoder.encode(JSON.stringify(progress) + '\n'));
				}
				controller.enqueue(encoder.encode(JSON.stringify({ status: 'done', percent: 100 }) + '\n'));
			} catch (e) {
				const message = e instanceof Error ? e.message : 'pull failed';
				controller.enqueue(
					encoder.encode(JSON.stringify({ status: 'error', error: message }) + '\n')
				);
			} finally {
				controller.close();
			}
		}
	});

	return new Response(stream, {
		headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' }
	});
};
