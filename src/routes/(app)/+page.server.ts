import type { PageServerLoad } from './$types';
import { getRepositories } from '../../lib/server/db';
import { buildDemoCatalog } from '../../lib/server/providers/demo/catalog';
import { MOODS, type MoodDimension } from '../../lib/moods';
import type { ShelfTrack } from '../../lib/components/MoodShelf.svelte';

const MAX_PER_SHELF = 14;

interface Shelf {
	key: MoodDimension;
	label: string;
	color: string;
	count: number;
	tracks: ShelfTrack[];
}

/**
 * Wires the Library to the real seeded demo data. Until the mood engine exists
 * (Milestone 2) we group by the demo catalog's declared mood — a stand-in that the
 * engine's computed mood_scores will replace, with the exact same shelf shape.
 */
export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		return { seeded: false, trackCount: 0, shelves: [] as Shelf[] };
	}

	const repositories = getRepositories();
	const tracks = repositories.tracks.listByUser(locals.user.id);
	const moodByProvider = new Map<string, MoodDimension>(
		buildDemoCatalog().map((s) => [s.providerTrackId, s.mood])
	);

	const buckets = new Map<MoodDimension, ShelfTrack[]>();
	const counts = new Map<MoodDimension, number>();

	for (const t of tracks) {
		const mood = moodByProvider.get(t.providerTrackId);
		if (!mood) continue; // non-demo tracks have no declared mood yet
		counts.set(mood, (counts.get(mood) ?? 0) + 1);
		const bucket = buckets.get(mood) ?? [];
		if (bucket.length < MAX_PER_SHELF) {
			const plays = t.playCount > 0 ? `${t.playCount} ${t.playCount === 1 ? 'play' : 'plays'}` : null;
			bucket.push({
				id: t.id,
				title: t.title,
				artist: t.artist,
				detail: [t.genre, plays].filter(Boolean).join(' · ')
			});
			buckets.set(mood, bucket);
		}
	}

	const shelves: Shelf[] = MOODS.filter((m) => counts.has(m.key)).map((m) => ({
		key: m.key,
		label: m.label,
		color: m.color,
		count: counts.get(m.key) ?? 0,
		tracks: buckets.get(m.key) ?? []
	}));

	return { seeded: true, trackCount: tracks.length, shelves };
};
