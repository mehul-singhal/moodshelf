import type { Actions, PageServerLoad } from './$types';
import { getLibrary } from '../../lib/server/library';
import { getRepositories } from '../../lib/server/db';
import { analyzeLibrary, estimateAnalysis } from '../../lib/server/mood/analyze';
import { getActiveModel } from '../../lib/server/ai/config';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		return {
			seeded: false,
			analyzed: false,
			trackCount: 0,
			shelves: [],
			reviewCount: 0,
			unsortedCount: 0
		};
	}
	const lib = getLibrary(getRepositories(), locals.user.id);
	return { seeded: lib.trackCount > 0, ...lib };
};

export const actions: Actions = {
	analyze: async ({ request, locals }) => {
		if (!locals.user) return fail(401);
		const repos = getRepositories();
		const model = getActiveModel(repos, locals.user.id);
		const confirmed = (await request.formData()).get('confirm') === 'true';

		// Paid model = the user's money: show an estimate and require one confirmation.
		if (model?.paid && !confirmed) {
			const est = estimateAnalysis(repos, locals.user.id);
			return { needsConfirm: true, estimate: est, modelLabel: model.label };
		}

		try {
			await analyzeLibrary(repos, locals.user.id, model);
			return { analyzed: true };
		} catch (e) {
			return fail(500, {
				analyzeError: e instanceof Error ? e.message : 'Analysis failed. Please try again.'
			});
		}
	}
};
