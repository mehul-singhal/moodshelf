<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import ConfidenceBar from '#lib/components/ConfidenceBar.svelte';
	import { MOOD_BY_KEY } from '../../../lib/moods';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Review · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Review</h1>
	<p>
		{#if data.total > 0}<strong>{data.total.toLocaleString()}</strong> songs the engine wasn’t sure about.{:else}Songs
			the engine wasn’t sure about.{/if} Your choice always wins — pick a mood or leave it.
	</p>
</header>

{#if !data.seeded}
	<EmptyState
		title="Nothing to review yet"
		icon={[
			'M22 12h-6l-2 3h-4l-2-3H2',
			'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'
		]}
	>
		Analyze your library from the Library tab and anything uncertain will collect here.
	</EmptyState>
{:else if data.items.length === 0}
	<EmptyState
		title="All caught up"
		icon={['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4 12 14.01l-3-3']}
	>
		Every song has a confident mood or your manual pick. Nice.
	</EmptyState>
{:else}
	<div class="toolbar">
		<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
		<form method="POST" action="?/acceptAll" use:enhance>
			<button class="acceptall" type="submit">
				Accept all best guesses
			</button>
		</form>
		<span class="toolbar-note">
			Confirms the engine’s suggested mood for every song here at once. Your manual picks are
			untouched; you can still re-sort any song later.
		</span>
	</div>
	<div class="list">
		{#each data.items as item (item.trackId)}
			<article class="item">
				<div class="info">
					<div class="title">{item.title}</div>
					<div class="artist">{item.artist}</div>
					<div class="why">{item.rationale}</div>
					{#if item.suggestedMood}
						<div class="suggested">
							<span>Best guess: <strong>{MOOD_BY_KEY[item.suggestedMood].label}</strong></span>
							{#if item.suggestedConfidence !== null}
								<ConfidenceBar
									value={item.suggestedConfidence}
									color={MOOD_BY_KEY[item.suggestedMood].color}
									label="Confidence"
								/>
							{/if}
						</div>
					{/if}
				</div>
				<div class="actions">
					<span class="pick-label">Pick a mood:</span>
					<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
					<form method="POST" action="?/assign" use:enhance>
						<input type="hidden" name="trackId" value={item.trackId} />
						<div class="moods">
							{#each data.moods as m (m.key)}
								<button
									class={['chip', item.suggestedMood === m.key && 'hint']}
									style="--m: {m.color}"
									name="mood"
									value={m.key}
									type="submit"
								>
									{m.label}
								</button>
							{/each}
						</div>
						<button class="skip" formaction="?/unsort" type="submit">Leave unsorted</button>
					</form>
				</div>
			</article>
		{/each}
	</div>
	{#if data.shown < data.total}
		<div class="more">
			<span>Showing {data.shown.toLocaleString()} of {data.total.toLocaleString()}.</span>
			<form method="GET" class="moreform">
				<input type="hidden" name="show" value={data.shown + 200} />
				<button class="loadmore" type="submit">Show more</button>
			</form>
		</div>
	{/if}
{/if}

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
	.list {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
		margin-bottom: var(--space-4);
		padding: var(--space-3) var(--space-4);
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
	}
	.acceptall {
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		white-space: nowrap;
		color: var(--accent-ink);
		background: color-mix(in srgb, var(--accent) 14%, var(--bg));
		border: 1px solid var(--accent);
		border-radius: var(--radius-pill);
		padding: 7px 18px;
		cursor: pointer;
		transition: background var(--transition-fast);
	}
	.acceptall:hover {
		background: color-mix(in srgb, var(--accent) 22%, var(--bg));
	}
	.toolbar-note {
		font-size: var(--text-xs);
		color: var(--ink-soft);
		flex: 1;
		min-width: 200px;
	}
	.more {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		justify-content: center;
		margin-top: var(--space-5);
		font-size: var(--text-sm);
		color: var(--ink-soft);
	}
	.loadmore {
		font: inherit;
		font-weight: 600;
		color: var(--accent-ink);
		text-decoration: none;
		background: var(--bg-raised);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-pill);
		padding: 6px 16px;
		cursor: pointer;
	}
	.item {
		display: flex;
		gap: var(--space-5);
		justify-content: space-between;
		flex-wrap: wrap;
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: var(--space-4) var(--space-5);
	}
	.info {
		min-width: 220px;
		flex: 1;
	}
	.title {
		font-weight: 600;
	}
	.artist {
		font-size: var(--text-sm);
		color: var(--ink-soft);
		margin-top: 1px;
	}
	.why {
		font-size: var(--text-xs);
		color: var(--ink-faint);
		margin-top: var(--space-2);
	}
	.suggested {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-3);
		font-size: var(--text-xs);
		color: var(--ink-soft);
	}
	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		align-items: flex-start;
	}
	.pick-label {
		font-size: var(--text-xs);
		color: var(--ink-faint);
		font-weight: 600;
	}
	.moods {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.chip {
		font: inherit;
		font-size: var(--text-xs);
		font-weight: 600;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--border);
		background: color-mix(in srgb, var(--m) 12%, var(--bg));
		color: var(--ink);
		cursor: pointer;
		transition: border-color var(--transition-fast);
	}
	.chip:hover {
		border-color: var(--m);
	}
	.chip.hint {
		border-color: var(--m);
		box-shadow: 0 0 0 1px var(--m);
	}
	.skip {
		font: inherit;
		font-size: var(--text-xs);
		color: var(--ink-faint);
		background: none;
		border: none;
		cursor: pointer;
		padding: 2px 0;
		text-decoration: underline;
	}
	.skip:hover {
		color: var(--ink-soft);
	}
</style>
