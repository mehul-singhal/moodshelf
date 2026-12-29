import { spawn } from 'node:child_process';
import type { ProviderTrack } from '../types';
import { PYTHON_BRIDGE } from './bridgeScript';

/** Python interpreter to use. Point MOODSHELF_PYTHON at a venv that has ytmusicapi. */
function python(): string {
	return process.env.MOODSHELF_PYTHON || 'python3';
}

export interface BridgeRequest {
	command: 'probe' | 'list' | 'create';
	auth?: unknown;
	name?: string;
	videoIds?: string[];
}

/**
 * Run the ytmusicapi bridge: pipe one JSON request to stdin, read one JSON response.
 * The Python source is passed via `-c` (no file to ship); auth travels via stdin, never
 * a temp file. Local-only (shells out to Python).
 */
export function runBridge<T>(req: BridgeRequest, timeoutMs = 60_000): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const child = spawn(python(), ['-c', PYTHON_BRIDGE], { stdio: ['pipe', 'pipe', 'pipe'] });
		let out = '';
		let err = '';
		const timer = setTimeout(() => {
			child.kill();
			reject(new Error('YouTube Music bridge timed out'));
		}, timeoutMs);

		child.stdout.on('data', (d) => (out += d));
		child.stderr.on('data', (d) => (err += d));
		child.on('error', (e) => {
			clearTimeout(timer);
			reject(new Error(`Could not run Python (${python()}): ${e.message}`));
		});
		child.on('close', () => {
			clearTimeout(timer);
			try {
				const parsed = JSON.parse(out.trim() || '{}') as T & { error?: string };
				if (parsed.error) reject(new Error(parsed.error));
				else resolve(parsed);
			} catch {
				reject(new Error(err.trim() || 'YouTube Music bridge returned no data'));
			}
		});

		child.stdin.write(JSON.stringify(req));
		child.stdin.end();
	});
}

/** Is the Python bridge usable (python present + ytmusicapi installed)? */
export async function probeBridge(): Promise<{ ok: boolean; version?: string; error?: string }> {
	try {
		return await runBridge<{ ok: boolean; version?: string }>({ command: 'probe' }, 15_000);
	} catch (e) {
		return { ok: false, error: e instanceof Error ? e.message : String(e) };
	}
}

interface RawTrack {
	providerTrackId?: string | null;
	title?: string | null;
	artist?: string | null;
	album?: string | null;
	durationSec?: number | null;
}

/** Normalize the bridge's track rows into ProviderTracks. Pure — unit-tested. */
export function toProviderTracks(rows: RawTrack[]): ProviderTrack[] {
	const out: ProviderTrack[] = [];
	for (const r of rows) {
		if (!r.providerTrackId || !r.title) continue;
		out.push({
			providerTrackId: r.providerTrackId,
			title: r.title,
			artist: r.artist || '(Unknown artist)',
			album: r.album ?? null,
			genre: null, // YTM doesn't expose genre
			year: null,
			durationSec: typeof r.durationSec === 'number' ? r.durationSec : null,
			language: null
			// No play/skip counts — YTM doesn't expose listening behavior.
		});
	}
	return out;
}

export async function listYtmLibrary(auth: unknown): Promise<ProviderTrack[]> {
	const res = await runBridge<{ tracks: RawTrack[] }>({ command: 'list', auth }, 120_000);
	return toProviderTracks(res.tracks ?? []);
}

export async function createYtmPlaylist(
	auth: unknown,
	name: string,
	videoIds: string[]
): Promise<{ playlistId: string; count: number }> {
	return runBridge<{ playlistId: string; count: number }>(
		{ command: 'create', auth, name, videoIds },
		120_000
	);
}
