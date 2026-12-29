<script module lang="ts">
	export interface ShelfTrack {
		id: string;
		title: string;
		artist: string;
		/** Plain-language reason, e.g. "Tagged chill · genre Lo-fi". */
		why: string;
		/** 0..1 for an engine suggestion; null for a manual pick. */
		confidence: number | null;
		manual: boolean;
	}
</script>

<script lang="ts">
	import ConfidenceBar from './ConfidenceBar.svelte';

	interface Props {
		label: string;
		/** A CSS mood token, e.g. "var(--mood-chill)". */
		color: string;
		count: number;
		tracks: ShelfTrack[];
	}
	let { label, color, count, tracks }: Props = $props();
</script>

<section class="shelf" style="--m: {color}">
	<header>
		<span class="dot" aria-hidden="true"></span>
		<h2>{label}</h2>
		<span class="count">{count} {count === 1 ? 'song' : 'songs'}</span>
	</header>
	<div class="row">
		{#each tracks as t (t.id)}
			<article class="tile">
				<span class="art" aria-hidden="true"></span>
				<div class="title" title={t.title}>{t.title}</div>
				<div class="artist" title={t.artist}>{t.artist}</div>
				{#if t.manual}
					<div class="pick">✓ Your pick</div>
				{:else if t.confidence !== null}
					<ConfidenceBar value={t.confidence} {color} label="Mood confidence" />
				{/if}
				{#if t.why}<div class="why" title={t.why}>{t.why}</div>{/if}
			</article>
		{/each}
	</div>
</section>

<style>
	.shelf {
		margin-bottom: var(--space-8);
	}
	header {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-4);
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--m);
		flex: none;
	}
	h2 {
		font-size: var(--text-lg);
		margin: 0;
	}
	.count {
		color: var(--ink-faint);
		font-size: var(--text-xs);
		font-weight: 600;
		margin-left: auto;
	}
	.row {
		display: flex;
		gap: var(--space-4);
		overflow-x: auto;
		padding-bottom: var(--space-2);
		scroll-snap-type: x proximity;
		scrollbar-width: thin;
	}
	.tile {
		flex: none;
		width: 150px;
		scroll-snap-align: start;
	}
	.art {
		display: block;
		width: 150px;
		height: 150px;
		border-radius: var(--radius-md);
		margin-bottom: var(--space-2);
		background:
			radial-gradient(
				circle at 30% 25%,
				color-mix(in srgb, var(--m) 55%, transparent),
				transparent 60%
			),
			linear-gradient(
				145deg,
				color-mix(in srgb, var(--m) 40%, var(--bg-raised)),
				color-mix(in srgb, var(--m) 12%, var(--bg-sunken))
			);
		border: 1px solid var(--border);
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
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		margin-top: 1px;
		margin-bottom: var(--space-2);
	}
	.pick {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
	}
	.why {
		font-size: var(--text-xs);
		color: var(--ink-faint);
		margin-top: var(--space-2);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
</style>
