<script module lang="ts">
	export interface ShelfTrack {
		id: string;
		title: string;
		artist: string;
		/** Short plain-language detail, e.g. "Pop · 24 plays". */
		detail: string;
	}
</script>

<script lang="ts">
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
				<div class="detail">{t.detail}</div>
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
	}
	.detail {
		font-size: var(--text-xs);
		color: var(--ink-faint);
		margin-top: var(--space-1);
	}
</style>
