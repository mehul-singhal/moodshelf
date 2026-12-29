import { MOODS, type MoodDimension } from '../../moods';
import type { SignalKind } from '../db/schema';
import type { FusedMood, MoodEvidence } from './types';

const DIMS: MoodDimension[] = MOODS.map((m) => m.key);

/** At or above this confidence, an assignment is auto-applied; below it, the track
 *  goes to Review for a human. Tuned for the 12-mood taxonomy: scores spread across more
 *  dimensions, so a clear top mood lands lower than it did with 6 moods — 0.45 keeps a
 *  decisive winner out of Review while genuine near-ties (≤0.44) still ask for a human. */
export const CONFIDENCE_THRESHOLD = 0.45;

function round2(n: number): number {
	return Math.round(n * 100) / 100;
}

/** Collapse evidence into the UI's "why": distinct details, strongest first. */
function contributingFrom(evidence: MoodEvidence[]): { source: SignalKind; detail: string }[] {
	const seen = new Set<string>();
	return [...evidence]
		.sort((a, b) => b.weight - a.weight)
		.filter((e) => {
			if (seen.has(e.detail)) return false;
			seen.add(e.detail);
			return true;
		})
		.map((e) => ({ source: e.source, detail: e.detail }));
}

function buildRationale(top: MoodDimension | null, contributing: { detail: string }[]): string {
	if (!top || contributing.length === 0) {
		return 'No signals yet — give it a listen or pick a mood yourself.';
	}
	const parts = contributing.slice(0, 3).map((c) => c.detail);
	const joined = parts.join(' · ');
	return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/**
 * Fuse weighted evidence into a per-track mood result.
 *
 * - `scores` is the normalized distribution across dimensions (shares that sum to 1).
 * - `confidence` combines COVERAGE (how much total evidence there is) with AGREEMENT
 *   (how clearly one dimension beats the runner-up). A lone weak vote → low
 *   confidence; several signals pointing the same way → high; a tie → low (so it
 *   lands in Review). It never depends on wall-clock or ordering, so it's stable.
 */
export function fuseMood(evidence: MoodEvidence[]): FusedMood {
	const raw = Object.fromEntries(DIMS.map((d) => [d, 0])) as Record<MoodDimension, number>;
	for (const e of evidence) raw[e.dimension] += e.weight;

	const totalMass = DIMS.reduce((sum, d) => sum + raw[d], 0);
	const scores = Object.fromEntries(
		DIMS.map((d) => [d, totalMass > 0 ? raw[d] / totalMass : 0])
	) as Record<MoodDimension, number>;

	if (totalMass <= 0) {
		return {
			scores,
			top: null,
			confidence: 0,
			rationale: buildRationale(null, []),
			contributing: []
		};
	}

	const ranked = [...DIMS].sort((a, b) => scores[b] - scores[a]);
	const top = ranked[0];
	const topShare = scores[top];
	const secondShare = scores[ranked[1]] ?? 0;

	const agreement = topShare > 0 ? (topShare - secondShare) / topShare : 0;
	const coverage = Math.min(1, totalMass / 2);
	const confidence = round2(coverage * (0.4 + 0.6 * agreement));

	const contributing = contributingFrom(evidence);
	return { scores, top, confidence, rationale: buildRationale(top, contributing), contributing };
}
