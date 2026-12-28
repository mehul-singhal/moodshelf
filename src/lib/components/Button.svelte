<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		variant?: 'primary' | 'subtle' | 'ghost';
		type?: 'button' | 'submit';
		disabled?: boolean;
		onclick?: () => void;
		children: Snippet;
	}

	let {
		variant = 'primary',
		type = 'button',
		disabled = false,
		onclick,
		children
	}: Props = $props();
</script>

<button class="btn {variant}" {type} {disabled} {onclick}>
	{@render children()}
</button>

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		font-size: var(--text-base);
		font-weight: 600;
		line-height: 1;
		padding: 10px 16px;
		border-radius: var(--radius-md);
		border: 1px solid transparent;
		cursor: pointer;
		transition:
			background var(--transition-fast),
			border-color var(--transition-fast),
			color var(--transition-fast);
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.primary {
		background: var(--accent);
		color: var(--on-accent);
	}
	.primary:hover:not(:disabled) {
		background: var(--accent-hover);
	}
	.subtle {
		background: var(--bg-sunken);
		color: var(--ink);
		border-color: var(--border);
	}
	.subtle:hover:not(:disabled) {
		border-color: var(--border-strong);
	}
	.ghost {
		background: transparent;
		color: var(--ink-soft);
	}
	.ghost:hover:not(:disabled) {
		background: var(--bg-sunken);
		color: var(--ink);
	}
</style>
