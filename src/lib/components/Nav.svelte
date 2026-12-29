<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	interface Props {
		/** 'rail' = vertical sidebar (desktop); 'tab' = horizontal bottom bar (mobile). */
		variant?: 'rail' | 'tab';
	}
	let { variant = 'rail' }: Props = $props();

	/** Route ids (incl. the (app) group) — what `resolve()` expects; it returns the URL path. */
	type RouteId =
		| '/(app)'
		| '/(app)/categories'
		| '/(app)/playlists'
		| '/(app)/review'
		| '/(app)/new'
		| '/(app)/settings';

	interface NavItem {
		id: RouteId;
		label: string;
		/** SVG path `d` strings for a 24×24 stroke icon. */
		d: string[];
		/** Optional circles [cx, cy, r] for icons that need them. */
		c?: [number, number, number][];
	}

	const items: NavItem[] = [
		{ id: '/(app)', label: 'Library', d: ['m16 6 4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16'] },
		{
			id: '/(app)/categories',
			label: 'Categories',
			d: [
				'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
				'M7 7h.01'
			]
		},
		{
			id: '/(app)/playlists',
			label: 'Playlists',
			d: ['M21 15V6', 'M19 18a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z', 'M3 12h7', 'M3 6h11', 'M3 18h4'],
			c: [[6, 18, 3]]
		},
		{
			id: '/(app)/review',
			label: 'Review',
			d: [
				'M22 12h-6l-2 3h-4l-2-3H2',
				'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'
			]
		},
		{
			id: '/(app)/new',
			label: 'New songs',
			d: [
				'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .962 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.962 0z',
				'M20 3v4',
				'M22 5h-4'
			]
		},
		{
			id: '/(app)/settings',
			label: 'Settings',
			d: [
				'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z'
			],
			c: [[12, 12, 3]]
		}
	];

	const cur = $derived(page.url.pathname);
	const links = $derived(
		items.map((item) => {
			const href = resolve(item.id);
			return { ...item, href, active: href === '/' ? cur === '/' : cur.startsWith(href) };
		})
	);
</script>

<ul class={['nav', variant]}>
	{#each links as item (item.id)}
		<li>
			<a
				href={item.href}
				class={['item', item.active && 'active']}
				aria-current={item.active ? 'page' : undefined}
			>
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					{#each item.d as d (d)}<path {d} />{/each}
					{#each item.c ?? [] as [cx, cy, r] (`${cx}-${cy}`)}<circle {cx} {cy} {r} />{/each}
				</svg>
				<span>{item.label}</span>
			</a>
		</li>
	{/each}
</ul>

<style>
	.nav {
		list-style: none;
		display: flex;
		margin: 0;
		padding: 0;
	}
	.nav.rail {
		flex-direction: column;
		gap: 2px;
	}
	.nav.tab {
		flex-direction: row;
		justify-content: space-around;
		width: 100%;
	}
	.item {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
		color: var(--ink-soft);
		text-decoration: none;
		font-weight: 600;
		font-size: var(--text-base);
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}
	.item:hover {
		background: var(--bg-sunken);
		color: var(--ink);
	}
	.item.active {
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
	.item svg {
		width: 20px;
		height: 20px;
		flex: none;
	}
	.tab .item {
		flex-direction: column;
		gap: 3px;
		padding: var(--space-2) var(--space-1);
		font-size: 10px;
		font-weight: 600;
		flex: 1;
		text-align: center;
	}
	.tab .item.active {
		background: transparent;
		color: var(--accent-ink);
	}
</style>
