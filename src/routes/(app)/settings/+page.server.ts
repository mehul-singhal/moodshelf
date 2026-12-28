import type { PageServerLoad } from './$types';
import { getRepositories } from '../../../lib/server/db';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		return { seeded: false, trackCount: 0, connections: [] };
	}
	const repositories = getRepositories();
	const connections = repositories.connections.listByUser(locals.user.id).map((c) => ({
		displayName: c.displayName,
		providerType: c.providerType,
		lastSyncAt: c.lastSyncAt
	}));
	return {
		seeded: true,
		trackCount: repositories.tracks.countByUser(locals.user.id),
		connections
	};
};
