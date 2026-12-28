/** Shared entity types and enums for the data layer. */

import type { ProviderCapabilities } from '../providers/types';

export type ProviderType = 'demo' | 'mac' | 'apple_api' | 'ytmusic_local' | 'spotify';

/** The built-in mood dimensions the engine scores against. */
export type MoodDimension = 'happy' | 'chill' | 'sad' | 'romantic' | 'energetic' | 'focus';

/** Where a signal's evidence came from. */
export type SignalKind = 'lyrics' | 'crowd_tags' | 'genre_map' | 'behavior';

/** How a category assignment was produced. */
export type AssignmentSource = 'manual' | 'rule' | 'genre_map' | 'ai';
export type AssignmentStatus = 'confirmed' | 'suggested' | 'rejected';

export interface User {
	id: string;
	displayName: string | null;
	createdAt: number;
}

export interface Track {
	id: string;
	userId: string;
	connectionId: string;
	providerTrackId: string;
	title: string;
	artist: string;
	album: string | null;
	genre: string | null;
	year: number | null;
	durationSec: number | null;
	language: string | null;
	cloudStatus: string | null;
	identityHash: string;
	playCount: number;
	skipCount: number;
	lastPlayedAt: number | null;
	dateAdded: number | null;
	firstSeenAt: number;
	createdAt: number;
}

/** Fields accepted when inserting a track; the repository fills id/timestamps/defaults. */
export interface NewTrack {
	connectionId: string;
	providerTrackId: string;
	title: string;
	artist: string;
	album?: string | null;
	genre?: string | null;
	year?: number | null;
	durationSec?: number | null;
	language?: string | null;
	cloudStatus?: string | null;
	identityHash: string;
	playCount?: number;
	skipCount?: number;
	lastPlayedAt?: number | null;
	dateAdded?: number | null;
}

export interface Connection {
	id: string;
	userId: string;
	providerType: ProviderType;
	displayName: string;
	authRef: string | null;
	capabilities: ProviderCapabilities;
	status: string;
	lastSyncAt: number | null;
	createdAt: number;
}

export interface NewConnection {
	providerType: ProviderType;
	displayName: string;
	capabilities: ProviderCapabilities;
	authRef?: string | null;
	status?: string;
}

export type LyricsStatus = 'found' | 'not_found' | 'instrumental';

export interface LyricsEntry {
	identityHash: string;
	source: string;
	plainText: string | null;
	hasSynced: boolean;
	instrumental: boolean;
	status: LyricsStatus;
	fetchedAt: number;
}

export interface NewLyrics {
	identityHash: string;
	source: string;
	status: LyricsStatus;
	plainText?: string | null;
	hasSynced?: boolean;
	instrumental?: boolean;
}

export interface Signal {
	id: string;
	userId: string;
	trackId: string;
	kind: SignalKind;
	payload: unknown;
	fetchedAt: number;
}

export interface NewSignal {
	trackId: string;
	kind: SignalKind;
	payload: unknown;
}
