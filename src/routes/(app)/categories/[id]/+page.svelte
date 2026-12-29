<script lang="ts">
	import TrackCard from '#lib/components/TrackCard.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import { resolve } from '$app/paths';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	const cat = $derived(data.category);
</script>

<svelte:head><title>{cat.name} · Moodshelf</title></svelte:head>

<a class="back" href={resolve('/(app)/categories')}>← Categories</a>
<header class="head">
	<span class="dot" style="background: {cat.color ?? 'var(--accent)'}"></span>
	<h1>{cat.name}</h1>
	<span class="count">{cat.tracks.length} songs</span>
</header>

{#if cat.tracks.length === 0}
	<EmptyState title="Nothing here yet">
		No songs match this shelf right now. Try adjusting its filters, or sort more songs from Review.
	</EmptyState>
{:else}
	<div class="list">
		{#each cat.tracks as t (t.id)}
			<TrackCard
				title={t.title}
				artist={t.artist}
				moodColor={cat.color ?? 'var(--accent)'}
				why={t.why}
				confidence={t.confidence ?? undefined}
			/>
		{/each}
	</div>
{/if}

<style>
	.back {
		display: inline-block;
		color: var(--ink-soft);
		text-decoration: none;
		font-size: var(--text-sm);
		margin-bottom: var(--space-4);
	}
	.back:hover {
		color: var(--ink);
	}
	.head {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-6);
	}
	.dot {
		width: 14px;
		height: 14px;
		border-radius: 50%;
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.count {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: var(--text-sm);
		font-weight: 600;
	}
	.list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: var(--space-3);
	}
</style>
