/** Theme preference: 'auto' follows the OS; 'light'/'dark' force a choice.
 *  The preference is stored; the concrete light/dark value is applied to <html data-theme>. */
export type ThemePref = 'auto' | 'light' | 'dark';

const STORAGE_KEY = 'moodshelf-theme';

export const theme = $state<{ pref: ThemePref; resolved: 'light' | 'dark' }>({
	pref: 'auto',
	resolved: 'light'
});

function systemPrefersDark(): boolean {
	return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolve(pref: ThemePref): 'light' | 'dark' {
	return pref === 'auto' ? (systemPrefersDark() ? 'dark' : 'light') : pref;
}

function apply(): void {
	theme.resolved = resolve(theme.pref);
	document.documentElement.setAttribute('data-theme', theme.resolved);
}

/** Call once on the client (e.g. in the root layout's onMount). */
export function initTheme(): void {
	const stored = localStorage.getItem(STORAGE_KEY) as ThemePref | null;
	theme.pref = stored ?? 'auto';
	apply();
	matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
		if (theme.pref === 'auto') apply();
	});
}

export function setTheme(pref: ThemePref): void {
	theme.pref = pref;
	localStorage.setItem(STORAGE_KEY, pref);
	apply();
}
