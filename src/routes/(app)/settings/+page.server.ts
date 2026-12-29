import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { getAiOverview } from '../../../lib/server/ai/status';
import { getAiConfig, setAiConfig } from '../../../lib/server/ai/config';
import { validateOpenAiKey } from '../../../lib/server/ai/openai';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) return { seeded: false, trackCount: 0, connections: [], ai: null };
	const repos = getRepositories();
	const connections = repos.connections.listByUser(locals.user.id).map((c) => ({
		displayName: c.displayName,
		providerType: c.providerType,
		lastSyncAt: c.lastSyncAt
	}));
	return {
		seeded: true,
		trackCount: repos.tracks.countByUser(locals.user.id),
		connections,
		ai: await getAiOverview(repos, locals.user.id)
	};
};

function str(form: FormData, key: string): string {
	const v = form.get(key);
	return typeof v === 'string' ? v.trim() : '';
}

export const actions: Actions = {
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
		if (!model || !cfg.baseUrl || !cfg.apiKey) return fail(400, { keyError: 'Verify a key first.' });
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
