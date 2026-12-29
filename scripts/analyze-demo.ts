/**
 * Score the demo library and build its mood categories + assignments, so you can
 * see the engine's output without any accounts. Run after seeding:
 *   npm run seed:demo && npm run analyze:demo
 * Honors DATABASE_PATH (defaults to data/moodshelf.db).
 */
import { openDatabase } from '../src/lib/server/db/connection';
import { createRepositories } from '../src/lib/server/db/repositories';
import { analyzeLibrary } from '../src/lib/server/mood/analyze';

const path = process.env.DATABASE_PATH ?? 'data/moodshelf.db';
const db = openDatabase(path);
const repos = createRepositories(db);

const user = repos.users.list()[0];
if (!user) {
	console.error('No user found. Run `npm run seed:demo` first.');
	process.exit(1);
}

const stats = await analyzeLibrary(repos, user.id);

console.log(`Analyzed library for user ${user.id} in ${path}`);
console.log(
	`  scored:        ${stats.scored}\n` +
		`  sorted:        ${stats.sorted}\n` +
		`  needs review:  ${stats.needsReview}\n` +
		`  unsorted:      ${stats.unsorted}\n` +
		`  rule matches:  ${stats.ruleAssignments}`
);

db.close();
