<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		padding?: string;
		children: Snippet;
	}

	let { padding = 'var(--space-4)', children }: Props = $props();
</script>

<div class="card" style="padding: {padding}">
	{@render children()}
</div>

<style>
	.card {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-sm);
	}
</style>
