<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** A CSS color (often a mood token like var(--mood-chill)). Tints the dot, text, and bg. */
		color?: string;
		children: Snippet;
	}

	let { color = 'var(--accent)', children }: Props = $props();
</script>

<span class="chip" style="--chip: {color}">
	<span class="dot" aria-hidden="true"></span>
	{@render children()}
</span>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-xs);
		font-weight: 650;
		padding: 4px 11px;
		border-radius: var(--radius-pill);
		color: color-mix(in srgb, var(--chip) 72%, var(--ink));
		background: color-mix(in srgb, var(--chip) 16%, var(--bg-raised));
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--chip);
	}
</style>
