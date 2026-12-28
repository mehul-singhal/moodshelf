<script lang="ts">
	import { resolve } from '$app/paths';
	// Temporary landing page. The real Library home arrives with the navigation shell (Section 6).
</script>

<svelte:head><title>Moodshelf</title></svelte:head>

<main class="landing">
	<div class="brand"><span class="logo"></span> Moodshelf</div>
	<h1>Your music, by how it feels.</h1>
	<p>
		Early development. The design system preview lives at <a href={resolve('/style')}>/style</a>.
	</p>
</main>

<style>
	.landing {
		max-width: 560px;
		margin: 0 auto;
		padding: var(--space-10) var(--space-5);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-family: var(--font-serif);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent-ink);
		margin-bottom: var(--space-6);
	}
	.logo {
		width: 22px;
		height: 22px;
		border-radius: 7px;
		background: var(--accent);
	}
	h1 {
		font-size: var(--text-2xl);
		margin-bottom: var(--space-3);
	}
	p {
		color: var(--ink-soft);
	}
</style>
