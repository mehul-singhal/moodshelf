import type { Actions, PageServerLoad } from './$types';
import { getLibrary } from '../../lib/server/library';
import { getRepositories } from '../../lib/server/db';
import { analyzeLibrary } from '../../lib/server/mood/analyze';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		return { seeded: false, analyzed: false, trackCount: 0, shelves: [], reviewCount: 0, unsortedCount: 0 };
	}
	const lib = getLibrary(getRepositories(), locals.user.id);
	return { seeded: lib.trackCount > 0, ...lib };
};

export const actions: Actions = {
	analyze: ({ locals }) => {
		if (!locals.user) return fail(401);
		analyzeLibrary(getRepositories(), locals.user.id);
		return { analyzed: true };
	}
};
