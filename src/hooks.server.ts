import type { Handle } from '@sveltejs/kit/hooks';
import { getRepositories } from './lib/server/db';

/**
 * Local single-user mode: the "current user" is the first user in the DB, created on
 * first run if the DB is empty so a fresh clone works immediately (connect a source and
 * go — no seeding required). This is the ONE place that resolves identity — when real
 * auth arrives it slots in here and nothing else changes, because every page already
 * reads `locals.user`.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const users = getRepositories().users;
	event.locals.user = users.list()[0] ?? users.create({ displayName: null });
	return resolve(event);
};
