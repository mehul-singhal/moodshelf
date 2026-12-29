/** Shared entity types and enums for the data layer. */

import type { ProviderCapabilities } from '../providers/types';
import type { MoodDimension } from '../../moods';

export type { MoodDimension } from '../../moods';

export type ProviderType = 'demo' | 'mac' | 'apple_api' | 'ytmusic_local' | 'spotify';

/** Where a signal's evidence came from. */
export type SignalKind = 'lyrics' | 'crowd_tags' | 'genre_map' | 'behavior' | 'ai';

/** How a category assignment was produced. */
export type AssignmentSource = 'manual' | 'rule' | 'signal' | 'ai';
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

export interface MoodScore {
	id: string;
	userId: string;
	trackId: string;
	dimension: MoodDimension;
	score: number;
	confidence: number;
	rationale: string | null;
	contributingSignals: unknown;
	model: string | null;
	createdAt: number;
}

/** One dimension's fused result for a track; the repository fills id/timestamp. */
export interface NewMoodScore {
	dimension: MoodDimension;
	score: number;
	confidence: number;
	rationale?: string | null;
	contributingSignals?: unknown;
	model?: string | null;
}

export type CategoryKind = 'mood' | 'custom';

export interface CategoryGroup {
	id: string;
	userId: string;
	name: string;
	kind: string;
	position: number;
	createdAt: number;
}

export interface Category {
	id: string;
	userId: string;
	groupId: string;
	name: string;
	emoji: string | null;
	color: string | null;
	description: string | null;
	hidden: boolean;
	kind: CategoryKind;
	/** Set only for the six default mood categories; null for custom ones. */
	moodKey: MoodDimension | null;
	position: number;
	createdAt: number;
}

export interface NewCategory {
	groupId: string;
	name: string;
	emoji?: string | null;
	color?: string | null;
	description?: string | null;
	kind?: CategoryKind;
	moodKey?: MoodDimension | null;
	position?: number;
}

/**
 * A field a rule can test on a track.
 * - `mood` — the engine's single top mood (string compare).
 * - `language` / `genre` / `artist` — track metadata (string compare).
 * - `mood_score` — a SECONDARY mood: value is `"<dimension>:<0..1>"`, compared with gte/lte
 *   against that dimension's fused score. This is what lets "has some confident energy"
 *   match without that mood having to be the single winner.
 * - `valence` / `energy` — the two AI axes (0..1): value is a number, compared with gte/lte.
 */
export type RuleField = 'mood' | 'language' | 'genre' | 'artist' | 'mood_score' | 'valence' | 'energy';
/** `equals`/`contains` for string fields; `gte`/`lte` for the numeric ones (mood_score/valence/energy). */
export type RuleOperator = 'equals' | 'contains' | 'gte' | 'lte';

export interface Rule {
	id: string;
	userId: string;
	categoryId: string;
	field: RuleField;
	operator: RuleOperator;
	value: string;
	priority: number;
	createdAt: number;
}

export interface NewRule {
	categoryId: string;
	field: RuleField;
	operator: RuleOperator;
	value: string;
	priority?: number;
}

export interface Assignment {
	id: string;
	userId: string;
	trackId: string;
	categoryId: string;
	source: AssignmentSource;
	confidence: number | null;
	reason: string | null;
	status: AssignmentStatus;
	createdAt: number;
}

export interface NewAssignment {
	trackId: string;
	categoryId: string;
	source: AssignmentSource;
	confidence?: number | null;
	reason?: string | null;
	status?: AssignmentStatus;
}

export type PlaylistStatus = 'draft' | 'synced';

export interface Playlist {
	id: string;
	userId: string;
	name: string;
	/** For a category-backed playlist, the source category's id. */
	categoryExpr: string | null;
	connectionId: string | null;
	providerPlaylistId: string | null;
	/** True when Moodshelf created it (so we never rewrite a playlist the user made). */
	createdByApp: boolean;
	linkedExisting: boolean;
	/** Don't write a playlist smaller than this (avoids a shelf of one song). */
	minSize: number;
	status: PlaylistStatus;
	createdAt: number;
}

export interface NewPlaylist {
	name: string;
	categoryExpr?: string | null;
	connectionId?: string | null;
	providerPlaylistId?: string | null;
	createdByApp?: boolean;
	linkedExisting?: boolean;
	minSize?: number;
	status?: PlaylistStatus;
}

export interface PlaylistTrack {
	id: string;
	playlistId: string;
	trackId: string;
	position: number;
	/** 1 once this membership has been committed (synced/exported). */
	written: boolean;
}

/** An append-only audit trail of every outbound write, so a sync is inspectable and safe. */
export type WriteOpType = 'sync_playlist' | 'export_playlist';
export type WriteOpStatus = 'done' | 'skipped' | 'error';

export interface WriteOp {
	id: string;
	userId: string;
	runId: string | null;
	connectionId: string | null;
	opType: WriteOpType;
	target: string | null;
	payloadHash: string | null;
	status: WriteOpStatus;
	error: string | null;
	createdAt: number;
}

export interface NewWriteOp {
	runId?: string | null;
	connectionId?: string | null;
	opType: WriteOpType;
	target?: string | null;
	payloadHash?: string | null;
	status: WriteOpStatus;
	error?: string | null;
}
