/** Server-side OS detection — gates local-only adapters (Mac, YT-Music-local) so they
 *  are never offered in a hosted build or on the wrong platform. */

export type Platform = 'mac' | 'windows' | 'linux' | 'other';

export function getPlatform(): Platform {
	switch (process.platform) {
		case 'darwin':
			return 'mac';
		case 'win32':
			return 'windows';
		case 'linux':
			return 'linux';
		default:
			return 'other';
	}
}

export function isMac(): boolean {
	return getPlatform() === 'mac';
}
