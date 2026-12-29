import { randomUUID } from 'node:crypto';
import type { Repositories } from '../../db/repositories';
import type { NewTrack } from '../../db/schema';
import { trackIdentityHash } from '../identity';

interface Arrival {
	title: string;
	artist: string;
	album: string;
	genre: string;
	year: number;
	durationSec: number;
	language: string;
	tags: string[];
	lyrics: string;
}

/** A small pool of fresh songs with clear moods, so analyzing the inbox visibly sorts them. */
const ARRIVALS: Arrival[] = [
	{
		title: 'Fireworks on Fifth',
		artist: 'The Citrus Hour',
		album: 'Night Market',
		genre: 'Pop',
		year: 2026,
		durationSec: 201,
		language: 'english',
		tags: ['feel-good', 'upbeat', 'party'],
		lyrics:
			'Hands in the air as the sky turns gold\nWe are young tonight and the night is ours to hold'
	},
	{
		title: 'Paper Boats',
		artist: 'Rhea Malhotra',
		album: 'Monsoon Letters',
		genre: 'Indie',
		year: 2026,
		durationSec: 247,
		language: 'hindi',
		tags: ['melancholy', 'rainy', 'heartbreak'],
		lyrics:
			'I set our promises adrift on the grey canal\nThe rain forgets your name before it reaches the ground'
	},
	{
		title: 'Slow Sunday',
		artist: 'Dust & Linen',
		album: 'Afternoons',
		genre: 'Lo-fi',
		year: 2026,
		durationSec: 188,
		language: 'english',
		tags: ['chill', 'mellow', 'coffeehouse'],
		lyrics: 'Steam off the cup and the whole day loose\nNowhere to be but here with you'
	},
	{
		title: 'Only When It Rains',
		artist: 'Arjun Veer',
		album: 'Closer',
		genre: 'R&B',
		year: 2026,
		durationSec: 232,
		language: 'hindi',
		tags: ['romantic', 'love', 'slow-dance'],
		lyrics:
			'Every language I learned just to say your name\nYour hand in mine and the city disappears'
	}
];

/**
 * Simulate a sync bringing in new songs: insert a batch of fresh tracks (with lyrics and
 * crowd-tag signals) but DON'T analyze them, so they land in the new-songs inbox. Each
 * call adds a new batch with unique provider ids, so it can be clicked repeatedly in the demo.
 */
export function injectDemoNewSongs(repos: Repositories, userId: string): number {
	const connection =
		repos.connections.listByUser(userId).find((c) => c.providerType === 'demo') ??
		repos.connections.listByUser(userId)[0];
	if (!connection) return 0;

	const newTracks: NewTrack[] = ARRIVALS.map((song) => ({
		connectionId: connection.id,
		providerTrackId: `demo-new-${randomUUID()}`,
		title: song.title,
		artist: song.artist,
		album: song.album,
		genre: song.genre,
		year: song.year,
		durationSec: song.durationSec,
		language: song.language,
		cloudStatus: null,
		// Nonce in the hash keeps repeated demo injects from colliding on the shared lyrics cache.
		identityHash: trackIdentityHash(`${song.title}#${randomUUID()}`, song.artist, song.durationSec),
		playCount: 0,
		skipCount: 0,
		lastPlayedAt: null,
		dateAdded: Date.now()
	}));

	const inserted = repos.tracks.insertMany(userId, newTracks);
	inserted.forEach((track, i) => {
		const song = ARRIVALS[i];
		repos.lyrics.upsert({
			identityHash: track.identityHash,
			source: 'demo',
			status: 'found',
			plainText: song.lyrics,
			hasSynced: false,
			instrumental: false
		});
		repos.signals.upsert(userId, {
			trackId: track.id,
			kind: 'crowd_tags',
			payload: { tags: song.tags }
		});
	});

	return inserted.length;
}
