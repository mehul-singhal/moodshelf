/**
 * Populate a local SQLite database with the demo library so you can see real data
 * without any accounts. Run it with: `npm run seed:demo`
 * Honors DATABASE_PATH (defaults to data/moodshelf.db).
 */
import { openDatabase } from '../src/lib/server/db/connection';
import { createRepositories } from '../src/lib/server/db/repositories';
import { seedDemoLibrary } from '../src/lib/server/providers/demo/seed';

const path = process.env.DATABASE_PATH ?? 'data/moodshelf.db';
const db = openDatabase(path);
const repos = createRepositories(db);

// Reuse the first user if the db was already seeded, otherwise create a demo user.
const user = repos.users.list()[0] ?? repos.users.create({ displayName: 'Demo User' });
const result = seedDemoLibrary(repos, user.id);

console.log(`Seeded demo library into ${path}`);
console.log(
	`  tracks:        ${result.trackCount}\n` +
		`  lyrics found:  ${result.lyricsFound}\n` +
		`  instrumental:  ${result.instrumental}\n` +
		`  no lyrics:     ${result.noLyrics}\n` +
		`  tag signals:   ${result.signalCount}`
);
console.log(`Total tracks for user ${user.id}: ${repos.tracks.countByUser(user.id)}`);

db.close();
