import type { MusicProvider, ProviderCapabilities, ProviderTrack } from '../types';
import { readMacLibrary } from './read';

/**
 * The macOS Music.app source. Runs only on the user's Mac (AppleScript), reads personal
 * listening signals the cloud APIs don't expose (play/skip counts), and can write
 * playlists back. Lyrics aren't in Music.app, so they're fetched from LRCLIB during sync.
 */
export const MAC_CAPABILITIES: ProviderCapabilities = {
	canReadLibrary: true,
	canCreatePlaylist: true,
	canAddTracks: true,
	canRemoveTracks: true,
	canDeletePlaylist: true,
	canReadLyrics: false,
	supportsAutoSort: true,
	isLocalOnly: true
};

export class MacProvider implements MusicProvider {
	readonly type = 'mac' as const;
	readonly displayName = 'Apple Music (this Mac)';
	readonly capabilities = MAC_CAPABILITIES;

	listTracks(): Promise<ProviderTrack[]> {
		return readMacLibrary();
	}
}
