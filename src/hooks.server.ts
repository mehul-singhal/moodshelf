import type { Handle } from '@sveltejs/kit/hooks';
import { getRepositories } from './lib/server/db';

/**
 * Local single-user mode: the "current user" is simply the first user in the DB
 * (if the library has been seeded/connected). This is the ONE place that resolves
 * identity — when real auth arrives it slots in here and nothing else changes,
 * because every page already reads `locals.user`.
 */
export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = getRepositories().users.list()[0] ?? null;
	return resolve(event);
};
