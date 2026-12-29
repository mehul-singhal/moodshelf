import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import {
	getCategories,
	createCustomCategory,
	createCategoryFromRules,
	createPresetCategory,
	findCategoryByName,
	deleteCustomCategory,
	type CategoryRuleInput
} from '../../../lib/server/library';
import { applyCustomRules } from '../../../lib/server/mood/analyze';
import { MOODS, type MoodDimension } from '../../../lib/moods';
import { PRESETS, presetColor } from '../../../lib/presets';

const MOOD_KEYS = new Set(MOODS.map((m) => m.key));

const presetCards = PRESETS.map((p) => ({
	slug: p.slug,
	name: p.name,
	emoji: p.emoji,
	description: p.description,
	color: presetColor(p)
}));

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user)
		return { seeded: false, groups: [], moods: MOODS, presets: presetCards };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	return {
		seeded: analyzed,
		groups: getCategories(repos, locals.user.id),
		moods: MOODS,
		presets: presetCards
	};
};

/** Parse the builder's hidden `conditions` field: a JSON array of {field, operator, value}. */
function parseConditions(raw: FormDataEntryValue | null): CategoryRuleInput[] {
	if (typeof raw !== 'string' || !raw.trim()) return [];
	const str = (v: unknown): string =>
		typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
			.map((r) => ({ field: str(r.field), operator: str(r.operator), value: str(r.value) }));
	} catch {
		return [];
	}
}

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const nameRaw = form.get('name');
		const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';
		if (!name) return fail(400, { error: 'Name is required.' });

		const repos = getRepositories();
		if (findCategoryByName(repos, locals.user.id, name)) {
			return fail(400, { error: `A shelf named “${name}” already exists.` });
		}
		const conditions = parseConditions(form.get('conditions'));

		if (conditions.length > 0) {
			const res = createCategoryFromRules(repos, locals.user.id, { name, rules: conditions });
			if (!res) return fail(400, { error: 'Add at least one valid condition.' });
			applyCustomRules(repos, locals.user.id); // populate from stored scores (no cost)
			return { created: true };
		}

		// Fallback: the lightweight mood + language quick form.
		const moodRaw = form.get('mood');
		const langRaw = form.get('language');
		const mood = typeof moodRaw === 'string' ? moodRaw : '';
		const language = typeof langRaw === 'string' ? langRaw.trim() : '';
		if (!MOOD_KEYS.has(mood as MoodDimension)) return fail(400, { error: 'Pick a mood.' });
		createCustomCategory(repos, locals.user.id, {
			name,
			mood: mood as MoodDimension,
			language: language || null
		});
		applyCustomRules(repos, locals.user.id);
		return { created: true };
	},

	preset: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const slug = form.get('slug');
		if (typeof slug !== 'string') return fail(400);
		const repos = getRepositories();
		const res = createPresetCategory(repos, locals.user.id, slug);
		if (!res) return fail(400, { error: 'Unknown preset.' });
		if (res.created) {
			applyCustomRules(repos, locals.user.id);
			return { created: true };
		}
		return { created: false, already: true };
	},

	remove: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const id = form.get('id');
		if (typeof id !== 'string') return fail(400);
		const ok = deleteCustomCategory(getRepositories(), locals.user.id, id);
		if (!ok) return fail(400, { error: 'Only custom shelves can be removed.' });
		return { removed: true };
	}
};
