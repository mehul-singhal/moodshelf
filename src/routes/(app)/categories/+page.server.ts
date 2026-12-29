import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { getCategories, createCustomCategory } from '../../../lib/server/library';
import { applyCustomRules } from '../../../lib/server/mood/analyze';
import { MOODS, type MoodDimension } from '../../../lib/moods';

const MOOD_KEYS = new Set(MOODS.map((m) => m.key));

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) return { seeded: false, groups: [], moods: MOODS };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	return { seeded: analyzed, groups: getCategories(repos, locals.user.id), moods: MOODS };
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const nameRaw = form.get('name');
		const moodRaw = form.get('mood');
		const langRaw = form.get('language');
		const name = typeof nameRaw === 'string' ? nameRaw.trim() : '';
		const mood = typeof moodRaw === 'string' ? moodRaw : '';
		const language = typeof langRaw === 'string' ? langRaw.trim() : '';
		if (!name) return fail(400, { error: 'Name is required.' });
		if (!MOOD_KEYS.has(mood as MoodDimension)) return fail(400, { error: 'Pick a mood.' });

		const repos = getRepositories();
		createCustomCategory(repos, locals.user.id, {
			name,
			mood: mood as MoodDimension,
			language: language || null
		});
		applyCustomRules(repos, locals.user.id); // populate it from existing scores (no cost)
		return { created: true };
	}
};
