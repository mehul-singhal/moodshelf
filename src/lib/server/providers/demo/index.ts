import type { MusicProvider, ProviderCapabilities, ProviderTrack } from '../types';
import { buildDemoCatalog, type DemoSong } from './catalog';

/**
 * The demo is a sandbox, so it advertises every capability — it can do anything the
 * UI might offer, letting the whole app be exercised with no accounts. It is NOT
 * local-only: bundled data works just as well in a hosted build.
 */
export const DEMO_CAPABILITIES: ProviderCapabilities = {
	canReadLibrary: true,
	canCreatePlaylist: true,
	canAddTracks: true,
	canRemoveTracks: true,
	canDeletePlaylist: true,
	canReadLyrics: true,
	supportsAutoSort: true,
	isLocalOnly: false
};

export class DemoProvider implements MusicProvider {
	readonly type = 'demo' as const;
	readonly displayName = 'Demo Library';
	readonly capabilities = DEMO_CAPABILITIES;
	private readonly catalog: DemoSong[];

	constructor(count?: number) {
		this.catalog = buildDemoCatalog(count);
	}

	listTracks(): Promise<ProviderTrack[]> {
		return Promise.resolve(this.catalog);
	}

	/** Demo-only: the full catalog including fabricated lyrics/tags, used by the seeder. */
	getCatalog(): DemoSong[] {
		return this.catalog;
	}
}
