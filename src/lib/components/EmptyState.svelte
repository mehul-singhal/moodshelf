<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** SVG path `d` strings for an optional 24×24 stroke icon. */
		icon?: string[];
		/** Body copy (supports markup / <code>). */
		children?: Snippet;
		/** Optional action area (e.g. a button or link). */
		action?: Snippet;
	}
	let { title, icon, children, action }: Props = $props();
</script>

<div class="empty">
	{#if icon}
		<div class="ico" aria-hidden="true">
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.75"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				{#each icon as d (d)}<path {d} />{/each}
			</svg>
		</div>
	{/if}
	<h2>{title}</h2>
	{#if children}<p>{@render children()}</p>{/if}
	{#if action}<div class="act">{@render action()}</div>{/if}
</div>

<style>
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: var(--space-3);
		padding: var(--space-10) var(--space-5);
		max-width: 420px;
		margin: var(--space-8) auto;
	}
	.ico {
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border-radius: var(--radius-lg);
		background: var(--bg-sunken);
		color: var(--ink-faint);
	}
	.ico svg {
		width: 28px;
		height: 28px;
	}
	h2 {
		font-size: var(--text-lg);
		margin: 0;
	}
	p {
		color: var(--ink-soft);
		margin: 0;
		line-height: 1.6;
	}
	.act {
		margin-top: var(--space-2);
	}
	:global(.empty p code) {
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 2px 6px;
		font-size: 0.9em;
	}
</style>
