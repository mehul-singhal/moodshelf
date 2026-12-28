<script lang="ts">
	import ConfidenceBar from './ConfidenceBar.svelte';

	interface Props {
		title: string;
		artist: string;
		/** CSS gradient or color for the placeholder cover art. */
		art?: string;
		moodColor?: string;
		/** Short plain-language reason, e.g. "tagged chill · 34 plays". */
		why?: string;
		confidence?: number;
	}

	let {
		title,
		artist,
		art = 'linear-gradient(135deg, var(--bg-sunken), var(--border-strong))',
		moodColor = 'var(--accent)',
		why,
		confidence
	}: Props = $props();
</script>

<div class="track">
	<span class="art" style="background: {art}" aria-hidden="true"></span>
	<div class="meta">
		<div class="title">{title}</div>
		<div class="artist">{artist}</div>
		{#if why !== undefined}
			<div class="why">
				{#if confidence !== undefined}
					<ConfidenceBar value={confidence} color={moodColor} label="Mood confidence" />
				{/if}
				<span>{why}</span>
			</div>
		{/if}
	</div>
</div>

<style>
	.track {
		display: flex;
		gap: var(--space-3);
		align-items: center;
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		padding: var(--space-3);
		transition: border-color var(--transition-fast);
	}
	.track:hover {
		border-color: var(--border-strong);
	}
	.art {
		width: 46px;
		height: 46px;
		border-radius: var(--radius-sm);
		flex: none;
	}
	.meta {
		min-width: 0;
	}
	.title {
		font-weight: 600;
		font-size: var(--text-sm);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.artist {
		font-size: var(--text-xs);
		color: var(--ink-soft);
		margin-top: 1px;
	}
	.why {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-top: var(--space-2);
		font-size: var(--text-xs);
		color: var(--ink-faint);
	}
</style>
