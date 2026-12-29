import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/**
 * Run an AppleScript via `osascript`, passing each line as a separate `-e` argument so
 * there's no shell quoting to get wrong. Local-only (macOS). The first call against
 * Music.app triggers a one-time macOS Automation permission prompt.
 */
export async function runOsascript(script: string, timeoutMs = 60_000): Promise<string> {
	const args = script.split('\n').flatMap((line) => ['-e', line]);
	const { stdout } = await run('osascript', args, {
		timeout: timeoutMs,
		maxBuffer: 64 * 1024 * 1024
	});
	return stdout;
}
