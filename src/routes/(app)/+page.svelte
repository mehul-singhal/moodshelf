<script lang="ts">
	import MoodShelf from '#lib/components/MoodShelf.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	// Disable submit + show activity while an action runs (prevents double-analyze).
	let busy = $state(false);
	const withBusy = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};
</script>

<svelte:head><title>Library · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Your library</h1>
	{#if data.seeded && data.analyzed}
		<p>{data.trackCount} songs, grouped by how they feel.</p>
	{/if}
</header>

{#if !data.seeded}
	<EmptyState title="No music yet" icon={['m16 6 4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16']}>
		Connect your library in <a href={resolve('/(app)/settings')}>Settings → Sources</a> (Apple Music
		on a Mac), or try the 200-song demo with <code>npm run seed:demo</code>.
	</EmptyState>
{:else if !data.analyzed}
	<EmptyState title="Ready to sort by mood" icon={['M12 3v18', 'M3 12h18']}>
		{data.trackCount} songs are loaded. Analyze them to sort by how they feel — it runs locally, no AI
		required.
		{#snippet action()}
			<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
			<form method="POST" action="?/analyze" use:enhance={withBusy}>
				<Button type="submit" disabled={busy}>{busy ? 'Analyzing…' : 'Analyze library'}</Button>
			</form>
		{/snippet}
	</EmptyState>
{:else}
	{#if form?.analyzeError}<p class="analyze-error">{form.analyzeError}</p>{/if}
	{#if form?.needsConfirm}
		<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
		<form class="confirm" method="POST" action="?/analyze" use:enhance={withBusy}>
			<p>
				Analyzing with <strong>{form.modelLabel}</strong> will send about
				<strong>{form.estimate.songs}</strong> songs’ lyrics to your cloud model (~{Math.round(
					form.estimate.approxTokens / 1000
				)}k tokens). This uses your API key and costs money at your model’s rate.
			</p>
			<input type="hidden" name="confirm" value="true" />
			<Button type="submit" disabled={busy}>{busy ? 'Analyzing…' : 'Analyze anyway'}</Button>
		</form>
	{/if}
	{#if data.reviewCount > 0 || data.unsortedCount > 0}
		<a class="banner" href={resolve('/(app)/review')}>
			<span>
				<strong>{data.reviewCount + data.unsortedCount}</strong> songs need your input —
				{data.reviewCount} to review, {data.unsortedCount} unsorted.
			</span>
			<span class="go">Review →</span>
		</a>
	{/if}
	{#each data.shelves as shelf (shelf.key)}
		<MoodShelf label={shelf.label} color={shelf.color} count={shelf.count} tracks={shelf.tracks} />
	{/each}
{/if}

<style>
	.head {
		margin-bottom: var(--space-8);
	}
	.analyze-error {
		background: color-mix(in srgb, var(--mood-sad) 20%, var(--bg));
		color: var(--ink);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
		margin: 0 0 var(--space-4);
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
	}
	.confirm {
		background: var(--accent-soft);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-md);
		padding: var(--space-4);
		margin-bottom: var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		align-items: flex-start;
		max-width: 620px;
	}
	.confirm p {
		margin: 0;
		font-size: var(--text-sm);
		line-height: 1.6;
	}
	.banner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		background: var(--accent-soft);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-md);
		padding: var(--space-3) var(--space-4);
		margin-bottom: var(--space-8);
		text-decoration: none;
		color: var(--ink);
		font-size: var(--text-sm);
	}
	.banner .go {
		color: var(--accent-ink);
		font-weight: 600;
		white-space: nowrap;
	}
	.banner strong {
		color: var(--accent-ink);
	}
</style>
