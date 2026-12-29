import { describe, it, expect } from 'vitest';
import { toProviderTracks } from './bridge';

describe('toProviderTracks (YouTube Music)', () => {
	it('normalizes bridge rows and drops incomplete ones', () => {
		const rows = [
			{ providerTrackId: 'v1', title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours', durationSec: 200 },
			{ providerTrackId: 'v2', title: 'No Artist Song', artist: null, album: null, durationSec: null },
			{ providerTrackId: null, title: 'No Id', artist: 'X' }, // dropped
			{ providerTrackId: 'v3', title: null, artist: 'Y' } // dropped
		];
		const tracks = toProviderTracks(rows);
		expect(tracks).toHaveLength(2);
		expect(tracks[0]).toMatchObject({
			providerTrackId: 'v1',
			title: 'Blinding Lights',
			artist: 'The Weeknd',
			album: 'After Hours',
			durationSec: 200,
			genre: null, // YTM has no genre
			language: null
		});
		expect(tracks[1].artist).toBe('(Unknown artist)'); // missing artist filled
	});

	it('returns [] for empty input', () => {
		expect(toProviderTracks([])).toEqual([]);
	});
});
