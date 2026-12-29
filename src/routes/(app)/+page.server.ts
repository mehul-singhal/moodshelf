import type { PageServerLoad } from './$types';
import { getLibrary } from '../../lib/server/library';
import { getRepositories } from '../../lib/server/db';
import { getAnalyzeStatus } from '../../lib/server/mood/analyzeJob';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		return {
			seeded: false,
			analyzed: false,
			trackCount: 0,
			shelves: [],
			reviewCount: 0,
			unsortedCount: 0,
			analyzeRun: null
		};
	}
	const repos = getRepositories();
	const lib = getLibrary(repos, locals.user.id);
	return {
		seeded: lib.trackCount > 0,
		...lib,
		analyzeRun: getAnalyzeStatus(repos, locals.user.id)
	};
};
