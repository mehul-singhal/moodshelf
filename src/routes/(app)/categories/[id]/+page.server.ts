import type { PageServerLoad } from './$types';
import { error } from '@sveltejs/kit';
import { getRepositories } from '../../../../lib/server/db';
import { getCategoryDetail } from '../../../../lib/server/library';

export const load: PageServerLoad = ({ locals, params }) => {
	if (!locals.user) error(401, 'Not signed in');
	const category = getCategoryDetail(getRepositories(), params.id);
	if (!category) error(404, 'Category not found');
	return { category };
};
