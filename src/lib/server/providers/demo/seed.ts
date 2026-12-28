import type { Repositories } from '../../db/repositories';
import type { NewTrack } from '../../db/schema';
import { trackIdentityHash } from '../identity';
import { DemoProvider, DEMO_CAPABILITIES } from './index';

export interface SeedResult {
	connectionId: string;
	trackCount: number;
	lyricsFound: number;
	instrumental: number;
	noLyrics: number;
	signalCount: number;
}

/**
 * Ingest the demo catalog for a user: create a 'demo' connection, insert the tracks,
 * populate the shared lyrics cache, and store crowd-tag signals. Mirrors what a real
 * provider sync will do, so the rest of the app can treat demo data like any source.
 */
export function seedDemoLibrary(repos: Repositories, userId: string): SeedResult {
	const provider = new DemoProvider();
	const catalog = provider.getCatalog();

	const connection = repos.connections.create(userId, {
		providerType: 'demo',
		displayName: provider.displayName,
		capabilities: DEMO_CAPABILITIES
	});

	const newTracks: NewTrack[] = catalog.map((song) => ({
		connectionId: connection.id,
		providerTrackId: song.providerTrackId,
		title: song.title,
		artist: song.artist,
		album: song.album,
		genre: song.genre,
		year: song.year,
		durationSec: song.durationSec,
		language: song.language,
		cloudStatus: song.cloudStatus,
		identityHash: trackIdentityHash(song.title, song.artist, song.durationSec ?? null),
		playCount: song.playCount,
		skipCount: song.skipCount,
		lastPlayedAt: song.lastPlayedAt ?? null,
		dateAdded: song.dateAdded ?? null
	}));

	// insertMany preserves input order, so inserted[i] corresponds to catalog[i].
	const inserted = repos.tracks.insertMany(userId, newTracks);

	const result: SeedResult = {
		connectionId: connection.id,
		trackCount: inserted.length,
		lyricsFound: 0,
		instrumental: 0,
		noLyrics: 0,
		signalCount: 0
	};

	inserted.forEach((track, i) => {
		const song = catalog[i];
		repos.lyrics.upsert({
			identityHash: track.identityHash,
			source: 'demo',
			status: song.lyricsStatus,
			plainText: song.lyrics,
			hasSynced: false,
			instrumental: song.instrumental
		});
		if (song.lyricsStatus === 'found') result.lyricsFound++;
		else if (song.lyricsStatus === 'instrumental') result.instrumental++;
		else result.noLyrics++;

		repos.signals.upsert(userId, {
			trackId: track.id,
			kind: 'crowd_tags',
			payload: { tags: song.tags }
		});
		result.signalCount++;
	});

	repos.connections.markSynced(connection.id);
	return result;
}
