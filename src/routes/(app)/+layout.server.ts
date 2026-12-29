import type { LayoutServerLoad } from './$types';
import { getRepositories } from '../../lib/server/db';
import { getAiConfig } from '../../lib/server/ai/config';

/**
 * Lightweight, config-only AI status for the header indicator — no network ping on
 * every navigation. The full live check (daemon up? which models?) runs only on the
 * Settings page. Here we just reflect what the user has configured.
 */
export const load: LayoutServerLoad = ({ locals }) => {
	if (!locals.user) return { ai: { active: false, label: null } };
	const c = getAiConfig(getRepositories(), locals.user.id);
	const label = c.mode === 'local' ? c.ollamaModel : c.mode === 'cloud' ? c.cloudModel : null;
	return { ai: { active: c.mode !== 'off' && Boolean(label), label: label ?? null } };
};
