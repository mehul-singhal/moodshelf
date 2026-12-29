import { describe, it, expect } from 'vitest';
import { parseMacLibrary } from './read';

const US = '\u001f';
const GS = '\u001d';

/** Build a fake osascript payload (nine US-joined property lists, GS-separated). */
function payload(cols: string[][]): string {
	return cols.map((c) => c.join(US)).join(GS);
}

describe('parseMacLibrary', () => {
	it('zips the parallel property lists into tracks', () => {
		const raw = payload([
			['AAA', 'BBB'], // persistent ids
			['Take On Me', 'Rehna Tu'], // names
			['a-ha', 'A.R. Rahman'], // artists
			['Hunting High and Low', 'Delhi-6'], // albums
			['Pop', 'Bollywood'], // genres
			['1985', '2009'], // years
			['228.52', '409.27'], // durations
			['4', '0'], // played counts
			['1', '2'] // skipped counts
		]);
		const tracks = parseMacLibrary(raw);
		expect(tracks).toHaveLength(2);
		expect(tracks[0]).toMatchObject({
			providerTrackId: 'AAA',
			title: 'Take On Me',
			artist: 'a-ha',
			genre: 'Pop',
			year: 1985,
			durationSec: 229,
			playCount: 4,
			skipCount: 1
		});
		expect(tracks[1].artist).toBe('A.R. Rahman');
	});

	it('maps "missing value" and empty optionals to null', () => {
		const raw = payload([
			['X'],
			['Untitled'],
			['Someone'],
			['missing value'], // album
			['missing value'], // genre
			['0'], // year 0 → null
			['missing value'], // duration → null
			['0'],
			['0']
		]);
		const [t] = parseMacLibrary(raw);
		expect(t.album).toBeNull();
		expect(t.genre).toBeNull();
		expect(t.year).toBeNull();
		expect(t.durationSec).toBeNull();
		expect(t.language).toBeNull();
	});

	it('returns [] for empty or malformed output', () => {
		expect(parseMacLibrary('')).toEqual([]);
		expect(parseMacLibrary('\n')).toEqual([]);
		expect(parseMacLibrary('only' + US + 'two' + GS + 'sections')).toEqual([]);
	});
});
