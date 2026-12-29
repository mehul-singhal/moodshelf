import type { MusicProvider, ProviderCapabilities, ProviderTrack } from '../types';
import { listYtmLibrary } from './bridge';

/**
 * YouTube Music via the Python `ytmusicapi` bridge. Local-only (shells out to Python
 * with the user's own auth) and never hosted. YTM exposes clean title/artist/album but
 * no genre or listening behavior, so mood comes from enrichment (LRCLIB + Last.fm).
 */
export const YTM_CAPABILITIES: ProviderCapabilities = {
	canReadLibrary: true,
	canCreatePlaylist: true,
	canAddTracks: true,
	canRemoveTracks: true,
	canDeletePlaylist: true,
	canReadLyrics: true,
	supportsAutoSort: true,
	isLocalOnly: true
};

export class YtmProvider implements MusicProvider {
	readonly type = 'ytmusic_local' as const;
	readonly displayName = 'YouTube Music';
	readonly capabilities = YTM_CAPABILITIES;
	private readonly auth: unknown;

	constructor(auth: unknown) {
		this.auth = auth;
	}

	listTracks(): Promise<ProviderTrack[]> {
		return listYtmLibrary(this.auth);
	}
}
