import type { Repositories } from './db/repositories';
import type { NewTrack, ProviderType } from './db/schema';
import type { MusicProvider } from './providers/types';
import { trackIdentityHash } from './providers/identity';
import { MacProvider } from './providers/mac';
import { isMac } from './platform';

export interface AvailableSource {
	type: ProviderType;
	displayName: string;
	/** Local-only sources only appear on the right OS. */
	localOnly: boolean;
}

/** The sources this build/host can actually connect right now (OS-gated). */
export function availableSources(): AvailableSource[] {
	const sources: AvailableSource[] = [];
	if (isMac()) {
		sources.push({ type: 'mac', displayName: 'Apple Music (this Mac)', localOnly: true });
	}
	return sources;
}

/** Construct a live provider for a connectable source type. */
export function makeProvider(type: ProviderType): MusicProvider | null {
	switch (type) {
		case 'mac':
			return isMac() ? new MacProvider() : null;
		default:
			return null; // demo is seeded directly; cloud providers arrive in later milestones
	}
}

export interface SyncResult {
	connectionId: string;
	added: number;
	total: number;
}

/**
 * Pull a provider's library into the database: reuse (or create) its connection, read
 * the current tracks, and insert any that are new (deduped by provider id within the
 * connection). Every run is bracketed by a sync_runs row for an auditable history.
 *
 * New tracks arrive unscored, so they land in the new-songs inbox rather than being
 * auto-filed — re-syncing is therefore safe and only surfaces genuinely new arrivals.
 */
export async function syncProvider(
	repos: Repositories,
	userId: string,
	provider: MusicProvider
): Promise<SyncResult> {
	const existing = repos.connections
		.listByUser(userId)
		.find((c) => c.providerType === provider.type);
	const connection =
		existing ??
		repos.connections.create(userId, {
			providerType: provider.type,
			displayName: provider.displayName,
			capabilities: provider.capabilities
		});

	const runId = repos.syncRuns.start(userId, connection.id);
	try {
		const tracks = await provider.listTracks();
		const have = new Set(
			repos.tracks
				.listByUser(userId)
				.filter((t) => t.connectionId === connection.id)
				.map((t) => t.providerTrackId)
		);

		const fresh: NewTrack[] = tracks
			.filter((t) => !have.has(t.providerTrackId))
			.map((t) => ({
				connectionId: connection.id,
				providerTrackId: t.providerTrackId,
				title: t.title,
				artist: t.artist,
				album: t.album ?? null,
				genre: t.genre ?? null,
				year: t.year ?? null,
				durationSec: t.durationSec ?? null,
				language: t.language ?? null,
				cloudStatus: t.cloudStatus ?? null,
				identityHash: trackIdentityHash(t.title, t.artist, t.durationSec ?? null),
				playCount: t.playCount ?? 0,
				skipCount: t.skipCount ?? 0,
				lastPlayedAt: t.lastPlayedAt ?? null,
				dateAdded: t.dateAdded ?? null
			}));

		const inserted = repos.tracks.insertMany(userId, fresh);
		repos.connections.markSynced(connection.id);
		repos.syncRuns.finish(runId, 'done', { added: inserted.length, total: tracks.length });
		return { connectionId: connection.id, added: inserted.length, total: tracks.length };
	} catch (e) {
		repos.syncRuns.finish(runId, 'error', { error: e instanceof Error ? e.message : String(e) });
		throw e;
	}
}
