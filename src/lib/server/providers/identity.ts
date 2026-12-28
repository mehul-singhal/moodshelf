import { createHash } from 'node:crypto';

/**
 * Normalize a track's title/artist so the "same" song from different sources collapses
 * to one identity — used to share the lyrics/tags cache across providers and users.
 * Strips feat./remix/soundtrack noise, punctuation, and casing.
 */
export function normalizeForIdentity(value: string): string {
	return value
		.toLowerCase()
		.replace(/\(.*?\)|\[.*?\]/g, ' ') // (feat. …), [… Remix], (From "…")
		.replace(/\bfeat\b.*$/g, ' ')
		.replace(/[^a-z0-9\u0080-￿]+/g, ' ') // keep letters/digits incl. non-Latin scripts
		.trim()
		.replace(/\s+/g, ' ');
}

/**
 * A stable identity hash for a track. Duration is bucketed to the nearest 2s so tiny
 * metadata differences between sources still match. Same song → same hash everywhere.
 */
export function trackIdentityHash(
	title: string,
	artist: string,
	durationSec?: number | null
): string {
	const bucket = durationSec ? Math.round(durationSec / 2) : 0;
	const key = `${normalizeForIdentity(artist)}|${normalizeForIdentity(title)}|${bucket}`;
	return createHash('sha1').update(key).digest('hex');
}
