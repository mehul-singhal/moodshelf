<script lang="ts">
	import MoodShelf from '#lib/components/MoodShelf.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Library · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Your library</h1>
	{#if data.seeded}
		<p>{data.trackCount} songs, grouped by how they feel.</p>
	{/if}
</header>

{#if !data.seeded}
	<EmptyState title="No music yet" icon={['m16 6 4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16']}>
		Load the 200-song demo library with <code>npm run seed:demo</code>, then refresh — no
		accounts or network needed. Connecting a real library comes in a later milestone.
	</EmptyState>
{:else}
	{#each data.shelves as shelf (shelf.key)}
		<MoodShelf label={shelf.label} color={shelf.color} count={shelf.count} tracks={shelf.tracks} />
	{/each}
{/if}

<style>
	.head {
		margin-bottom: var(--space-8);
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
	}
</style>
