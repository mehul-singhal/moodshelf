import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { getAiOverview } from '../../../lib/server/ai/status';
import { getAiConfig, setAiConfig } from '../../../lib/server/ai/config';
import { validateOpenAiKey } from '../../../lib/server/ai/openai';
import { availableSources, makeProvider, syncProvider } from '../../../lib/server/sync';
import {
	analyzeNewTracks,
	reshelveFromScores,
	getConfidenceThreshold
} from '../../../lib/server/mood/analyze';
import { enrichableCount } from '../../../lib/server/enrich';
import { validateLastfmKey } from '../../../lib/server/tags/lastfm';
import type { ProviderType } from '../../../lib/server/db/schema';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		return {
			seeded: false,
			trackCount: 0,
			connections: [],
			sources: [],
			ai: null,
			hasLastfmKey: false,
			enrichable: 0,
			autoSort: 0.45
		};
	}
	const repos = getRepositories();
	const userId = locals.user.id;
	const trackByConnection = new Map<string, number>();
	for (const t of repos.tracks.listByUser(userId)) {
		trackByConnection.set(t.connectionId, (trackByConnection.get(t.connectionId) ?? 0) + 1);
	}
	const connections = repos.connections.listByUser(userId).map((c) => ({
		id: c.id,
		displayName: c.displayName,
		providerType: c.providerType,
		lastSyncAt: c.lastSyncAt,
		trackCount: trackByConnection.get(c.id) ?? 0,
		/** Can we reconstruct a live provider to re-sync it? (demo can't be re-read) */
		resyncable: makeProvider(c.providerType) !== null
	}));
	const connectedTypes = new Set(connections.map((c) => c.providerType));
	const sources = availableSources().filter((s) => !connectedTypes.has(s.type));

	const hasLastfmKey = !!repos.settings.get(userId, 'lastfm_api_key');

	return {
		seeded: true,
		trackCount: repos.tracks.countByUser(userId),
		connections,
		sources,
		ai: await getAiOverview(repos, userId),
		hasLastfmKey,
		enrichable: enrichableCount(repos, userId, hasLastfmKey),
		autoSort: getConfidenceThreshold(repos, userId)
	};
};

function str(form: FormData, key: string): string {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

/** Connect/re-sync a provider by type, then sort any new arrivals (free, no paid AI). */
async function runSync(userId: string, type: ProviderType) {
	const provider = makeProvider(type);
	if (!provider) return fail(400, { syncError: 'That source can’t be synced here.' });
	const repos = getRepositories();
	try {
		const result = await syncProvider(repos, userId, provider);
		await analyzeNewTracks(repos, userId); // signal-based; no AI cost
		return { synced: true, added: result.added, total: result.total };
	} catch (e) {
		return fail(500, { syncError: e instanceof Error ? e.message : 'Sync failed.' });
	}
}

export const actions: Actions = {
	connectSource: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const type = str(await request.formData(), 'type') as ProviderType;
		return runSync(locals.user.id, type);
	},

	resync: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const type = str(await request.formData(), 'type') as ProviderType;
		return runSync(locals.user.id, type);
	},

	verifyLastfm: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const key = str(await request.formData(), 'apiKey');
		if (!key) return fail(400, { lastfmError: 'Paste your Last.fm API key.' });
		const result = await validateLastfmKey(key);
		if (!result.ok) return fail(400, { lastfmError: result.error });
		getRepositories().settings.set(locals.user.id, 'lastfm_api_key', key);
		return { lastfmOk: true };
	},

	removeLastfm: ({ locals }) => {
		if (!locals.user) return fail(401);
		getRepositories().settings.remove(locals.user.id, 'lastfm_api_key');
		return { lastfmRemoved: true };
	},

	/** Set how adventurous auto-sorting is, then instantly re-shelf from stored scores
	 *  (no re-analysis) so the Review pile reflects the new setting right away. */
	setAutoSort: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const v = Number(str(await request.formData(), 'value'));
		if (!Number.isFinite(v) || v < 0.2 || v > 0.7) return fail(400);
		const repos = getRepositories();
		repos.settings.set(locals.user.id, 'auto_sort_confidence', String(v));
		reshelveFromScores(repos, locals.user.id);
		return { autoSortSaved: true };
	},

	useLocal: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const model = str(await request.formData(), 'model');
		if (!model) return fail(400);
		setAiConfig(getRepositories(), locals.user.id, { mode: 'local', ollamaModel: model });
		return { ok: true };
	},

	turnOff: ({ locals }) => {
		if (!locals.user) return fail(401);
		const repos = getRepositories();
		setAiConfig(repos, locals.user.id, { ...getAiConfig(repos, locals.user.id), mode: 'off' });
		return { ok: true };
	},

	verifyKey: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const baseUrl = str(form, 'baseUrl');
		const apiKey = str(form, 'apiKey');
		if (!baseUrl || !apiKey) return fail(400, { keyError: 'Base URL and key are required.' });

		const result = await validateOpenAiKey({ baseUrl, apiKey });
		if (!result.ok) return fail(400, { keyError: result.error });

		// Persist the credentials (not yet active) so the user can pick a model next.
		const repos = getRepositories();
		setAiConfig(repos, locals.user.id, {
			...getAiConfig(repos, locals.user.id),
			baseUrl,
			apiKey
		});
		return { verified: true, models: result.models ?? [] };
	},

	useCloud: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const model = str(await request.formData(), 'model');
		const repos = getRepositories();
		const cfg = getAiConfig(repos, locals.user.id);
		if (!model || !cfg.baseUrl || !cfg.apiKey)
			return fail(400, { keyError: 'Verify a key first.' });
		setAiConfig(repos, locals.user.id, { ...cfg, mode: 'cloud', cloudModel: model });
		return { ok: true };
	},

	removeKey: ({ locals }) => {
		if (!locals.user) return fail(401);
		const repos = getRepositories();
		const cfg = getAiConfig(repos, locals.user.id);
		const mode = cfg.mode === 'cloud' ? 'off' : cfg.mode;
		setAiConfig(repos, locals.user.id, { mode, ollamaModel: cfg.ollamaModel });
		return { ok: true };
	}
};
