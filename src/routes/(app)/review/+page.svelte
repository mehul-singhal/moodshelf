<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
</script>

<svelte:head><title>Review · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Review</h1>
	<p>Suggestions that need a human — low-confidence or conflicting calls land here.</p>
</header>

<EmptyState
	title="Nothing to review"
	icon={[
		'M22 12h-6l-2 3h-4l-2-3H2',
		'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'
	]}
>
	When the mood engine isn’t sure where a song belongs, it asks you here instead of guessing.
	Every call shows its reasoning, and your choice always wins. This fills in once the engine runs.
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
