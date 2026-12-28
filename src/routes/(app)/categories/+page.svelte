<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
</script>

<svelte:head><title>Categories · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Categories</h1>
	<p>Your own shelves — a mood, or a mood crossed with a filter like “Chill + Hindi”.</p>
</header>

<EmptyState
	title="No categories yet"
	icon={[
		'M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z',
		'M7 7h.01'
	]}
>
	Categories let you shape the library into playlists on your own terms. Creating and editing
	them arrives with the mood engine in the next milestone.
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
