<script lang="ts">
	import { resolve } from '$app/paths';

	/** Visual stub for the Local-AI connection indicator. The real detection,
	 *  model picker, and pull flow land in Milestone 3 (in-app Ollama management);
	 *  for now this shows the resting "off" state and links to Settings → Local AI. */
	interface Props {
		status?: 'off' | 'no-model' | 'ready';
		model?: string | null;
		/** Compact = dot only (used in the mobile top bar). */
		compact?: boolean;
	}
	let { status = 'off', model = null, compact = false }: Props = $props();

	const current = $derived(
		status === 'ready'
			? { dot: 'var(--mood-focus)', label: model ?? 'Local AI' }
			: status === 'no-model'
				? { dot: 'var(--mood-happy)', label: 'No model' }
				: { dot: 'var(--ink-faint)', label: 'AI off' }
	);
</script>

<a
	class={['ai', compact && 'compact']}
	href={resolve('/(app)/settings')}
	title="Local AI — manage in Settings"
	aria-label={`Local AI: ${current.label}. Open settings.`}
>
	<span class="dot" style="background: {current.dot}"></span>
	{#if !compact}<span class="txt">{current.label}</span>{/if}
</a>

<style>
	.ai {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: 6px var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		background: var(--bg-raised);
		color: var(--ink-soft);
		text-decoration: none;
		font-size: var(--text-xs);
		font-weight: 600;
		transition:
			border-color var(--transition-fast),
			color var(--transition-fast);
	}
	.ai:hover {
		border-color: var(--border-strong);
		color: var(--ink);
	}
	.ai.compact {
		padding: 6px;
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		flex: none;
	}
</style>
