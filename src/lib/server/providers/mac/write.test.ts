import { describe, it, expect } from 'vitest';
import { buildWritePlaylistScript, playlistName, PLAYLIST_PREFIX } from './write';

describe('playlistName', () => {
	it('namespaces so user playlists are never clobbered', () => {
		expect(playlistName('Happy')).toBe(`${PLAYLIST_PREFIX}Happy`);
	});
});

describe('buildWritePlaylistScript', () => {
	it('embeds the escaped name and a quoted id list', () => {
		const script = buildWritePlaylistScript('Moodshelf – Chill', ['AA11', 'BB22']);
		expect(script).toContain('set plName to "Moodshelf – Chill"');
		expect(script).toContain('{"AA11", "BB22"}');
		expect(script).toContain('persistent ID is (pid as string)');
	});

	it('escapes quotes and backslashes in names and ids', () => {
		const script = buildWritePlaylistScript('Rock "n" Roll\\Metal', ['a"b']);
		expect(script).toContain('set plName to "Rock \\"n\\" Roll\\\\Metal"');
		expect(script).toContain('"a\\"b"');
	});
});
