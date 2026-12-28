// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** The current user in local single-user mode (first user in the DB), or null
			 *  if the library hasn't been seeded/connected yet. Auth is additive later —
			 *  hooks.server.ts is the one place that decides "who is the user". */
			user: import('./lib/server/db/schema').User | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
