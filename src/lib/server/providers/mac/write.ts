import { runOsascript } from './osascript';

/** Moodshelf-owned playlists are namespaced so we never touch a playlist the user made. */
export const PLAYLIST_PREFIX = 'Moodshelf – ';

export function playlistName(mood: string): string {
	return `${PLAYLIST_PREFIX}${mood}`;
}

/** Escape a string for embedding inside an AppleScript double-quoted literal. */
function esc(s: string): string {
	return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Build the AppleScript that makes a playlist's contents in Music.app exactly match
 * `persistentIds`: reuse the playlist if it already exists (clearing it first) or create
 * it, then add each track by its persistent ID. Returns the resulting track count.
 * Pure string-building so the escaping/quoting is unit-testable without a Mac.
 */
export function buildWritePlaylistScript(name: string, persistentIds: string[]): string {
	const idList = persistentIds.map((id) => `"${esc(id)}"`).join(', ');
	return `tell application "Music"
	set plName to "${esc(name)}"
	if (exists user playlist plName) then
		set pl to user playlist plName
		try
			delete (every track of pl)
		end try
	else
		set pl to make new user playlist with properties {name:plName}
	end if
	set lib to library playlist 1
	repeat with pid in {${idList}}
		try
			duplicate (first track of lib whose persistent ID is (pid as string)) to pl
		end try
	end repeat
	return (count of tracks of pl) as string
end tell`;
}

/** Create/replace a Music.app playlist to match the given tracks. Returns tracks written. */
export async function writeMacPlaylist(name: string, persistentIds: string[]): Promise<number> {
	if (persistentIds.length === 0) return 0;
	const out = await runOsascript(buildWritePlaylistScript(name, persistentIds));
	const n = Number.parseInt(out.trim(), 10);
	return Number.isFinite(n) ? n : 0;
}

/** Delete a Moodshelf playlist by name (used by tests/cleanup). Safe if it doesn't exist. */
export async function deleteMacPlaylist(name: string): Promise<void> {
	await runOsascript(
		`tell application "Music"
	if (exists user playlist "${esc(name)}") then delete user playlist "${esc(name)}"
end tell`
	);
}
