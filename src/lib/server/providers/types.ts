import type { ProviderType } from '../db/schema';

/**
 * What a music source can do. The UI reads these flags and only offers actions the
 * active source actually supports — so, e.g., an Apple Music API connection never
 * shows a "remove track" button. Verified per-provider during research (see the
 * project journal's capability matrix).
 */
export interface ProviderCapabilities {
	canReadLibrary: boolean;
	canCreatePlaylist: boolean;
	canAddTracks: boolean;
	canRemoveTracks: boolean;
	canDeletePlaylist: boolean;
	/** The source itself exposes lyrics (e.g. YT Music). When false, lyrics come from LRCLIB. */
	canReadLyrics: boolean;
	/** Mood/AI auto-sorting is permitted for this source (false for Spotify, by policy). */
	supportsAutoSort: boolean;
	/** Runs only on the user's own machine (Mac, YT-Music-local) — never in the hosted build. */
	isLocalOnly: boolean;
}

/** A track as returned by a source, before it is ingested into the database. */
export interface ProviderTrack {
	providerTrackId: string;
	title: string;
	artist: string;
	album?: string | null;
	genre?: string | null;
	year?: number | null;
	durationSec?: number | null;
	language?: string | null;
	cloudStatus?: string | null;
	/** Personal listening signals, when the source exposes them (Mac/demo do; the API does not). */
	playCount?: number;
	skipCount?: number;
	lastPlayedAt?: number | null;
	dateAdded?: number | null;
}

/**
 * The single interface every music source implements. Sources differ wildly in what
 * they allow, so behaviour is gated by `capabilities` rather than by type checks.
 */
export interface MusicProvider {
	readonly type: ProviderType;
	readonly displayName: string;
	readonly capabilities: ProviderCapabilities;
	/** Read the user's library. Async because real sources page over the network. */
	listTracks(): Promise<ProviderTrack[]>;
}
