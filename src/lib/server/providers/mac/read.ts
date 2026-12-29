import type { ProviderTrack } from '../types';
import { runOsascript } from './osascript';

const US = '\u001f'; // field separator — joins values within one property list
const GS = '\u001d'; // group separator — separates the property lists

/**
 * Read the whole library as nine parallel property lists (one Apple event each, so it's
 * fast even for thousands of tracks), joined with control-char delimiters that never
 * occur in metadata. We zip them back up by index in parseMacLibrary.
 */
const READ_LIBRARY_SCRIPT = `tell application "Music"
	set pl to library playlist 1
	set ids to persistent ID of every track of pl
	set nms to name of every track of pl
	set ars to artist of every track of pl
	set albs to album of every track of pl
	set gens to genre of every track of pl
	set yrs to year of every track of pl
	set durs to duration of every track of pl
	set pcs to played count of every track of pl
	set scs to skipped count of every track of pl
end tell
set AppleScript's text item delimiters to (character id 31)
set rec to (character id 29)
return (ids as string) & rec & (nms as string) & rec & (ars as string) & rec & (albs as string) & rec & (gens as string) & rec & (yrs as string) & rec & (durs as string) & rec & (pcs as string) & rec & (scs as string)`;

/** AppleScript's literal for an absent optional value. */
function str(v: string): string | null {
	return v === 'missing value' || v === '' ? null : v;
}
function int(v: string): number {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) ? n : 0;
}
function year(v: string): number | null {
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) && n > 0 ? n : null;
}
function dur(v: string): number | null {
	const n = Number.parseFloat(v);
	return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Parse the delimited osascript output into ProviderTracks. Pure and unit-tested — the
 * osascript call is isolated so the parsing logic can be verified without a Mac.
 */
export function parseMacLibrary(raw: string): ProviderTrack[] {
	const text = raw.replace(/\n+$/, '');
	if (!text) return [];
	const sections = text.split(GS);
	if (sections.length < 9) return [];
	const [ids, nms, ars, albs, gens, yrs, durs, pcs, scs] = sections.map((s) => s.split(US));

	const n = ids.length;
	const out: ProviderTrack[] = [];
	for (let i = 0; i < n; i++) {
		const providerTrackId = ids[i];
		if (!providerTrackId) continue;
		out.push({
			providerTrackId,
			title: str(nms[i] ?? '') ?? '(Unknown title)',
			artist: str(ars[i] ?? '') ?? '(Unknown artist)',
			album: str(albs[i] ?? ''),
			genre: str(gens[i] ?? ''),
			year: year(yrs[i] ?? ''),
			durationSec: dur(durs[i] ?? ''),
			language: null, // Music.app exposes no language field
			playCount: int(pcs[i] ?? '0'),
			skipCount: int(scs[i] ?? '0')
		});
	}
	return out;
}

/** Read the user's Music.app library (macOS only). */
export async function readMacLibrary(): Promise<ProviderTrack[]> {
	const raw = await runOsascript(READ_LIBRARY_SCRIPT);
	return parseMacLibrary(raw);
}
