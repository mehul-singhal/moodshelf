<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
</script>

<svelte:head><title>New songs · Moodshelf</title></svelte:head>

<header class="head">
	<h1>New songs</h1>
	<p>Songs added since your last sync, waiting for a one-tap home.</p>
</header>

<EmptyState
	title="You’re all caught up"
	icon={[
		'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .962 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.962 0z',
		'M20 3v4',
		'M22 5h-4'
	]}
>
	After you connect and sync a library, anything new shows up here so you can sort it in one tap
	instead of hunting for it. The new-songs inbox is built alongside the real library adapters.
</EmptyState>

<style>
	.head {
		margin-bottom: var(--space-6);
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
