import type { Actions, PageServerLoad } from './$types';
import { fail } from '@sveltejs/kit';
import { getRepositories } from '../../../lib/server/db';
import { getReview, setTrackMood, acceptAllSuggestions } from '../../../lib/server/library';
import { MOODS, type MoodDimension } from '../../../lib/moods';

const MOOD_KEYS = new Set(MOODS.map((m) => m.key));

export const load: PageServerLoad = ({ locals, url }) => {
	if (!locals.user) return { seeded: false, items: [], total: 0, shown: 0, moods: MOODS };
	const repos = getRepositories();
	const analyzed = repos.moodScores.listByUser(locals.user.id).length > 0;
	const requested = Number(url.searchParams.get('show'));
	const show = Number.isFinite(requested) && requested > 0 ? Math.min(requested, 2000) : 100;
	const { items, total } = getReview(repos, locals.user.id, show);
	return { seeded: analyzed, items, total, shown: items.length, moods: MOODS };
};

export const actions: Actions = {
	assign: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const trackId = form.get('trackId');
		const mood = form.get('mood');
		if (
			typeof trackId !== 'string' ||
			typeof mood !== 'string' ||
			!MOOD_KEYS.has(mood as MoodDimension)
		)
			return fail(400);
		setTrackMood(getRepositories(), locals.user.id, trackId, mood as MoodDimension);
		return { ok: true };
	},
	unsort: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const form = await request.formData();
		const trackId = form.get('trackId');
		if (typeof trackId !== 'string') return fail(400);
		setTrackMood(getRepositories(), locals.user.id, trackId, null);
		return { ok: true };
	},
	acceptAll: ({ locals }) => {
		if (!locals.user) return fail(401);
		const accepted = acceptAllSuggestions(getRepositories(), locals.user.id);
		return { ok: true, accepted };
	}
};
