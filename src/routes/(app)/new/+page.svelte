<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';

	let { data, form }: { data: PageData; form?: Record<string, number> } = $props();
</script>

<svelte:head><title>New songs · Moodshelf</title></svelte:head>

<header class="head">
	<div>
		<h1>New songs</h1>
		<p>
			Songs added since your last sync land here first — nothing is auto-filed until you sort them.
		</p>
	</div>
	<div class="actions">
		<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
		<form method="POST" action="?/inject" use:enhance>
			<Button variant="subtle" type="submit">Simulate new songs</Button>
		</form>
		{#if data.inbox.length > 0}
			<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
			<form method="POST" action="?/sort" use:enhance>
				<Button type="submit">
					Sort {data.inbox.length}
					{data.inbox.length === 1 ? 'song' : 'songs'}
				</Button>
			</form>
		{/if}
	</div>
</header>

{#if form?.injected}
	<p class="toast">Added {form.injected} new songs to the inbox. Sort them when you’re ready.</p>
{:else if form?.sorted}
	<p class="toast">
		Sorted {form.sorted}
		{form.sorted === 1 ? 'song' : 'songs'} — {form.confident} shelved, {form.review}
		sent to <a href={resolve('/(app)/review')}>Review</a>.
	</p>
{/if}

{#if data.inbox.length === 0}
	<EmptyState
		title="You’re all caught up"
		icon={[
			'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .962 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.962 0z',
			'M20 3v4',
			'M22 5h-4'
		]}
	>
		Anything new from a sync shows up here so you can sort it in one tap instead of hunting for it.
		Use <strong>Simulate new songs</strong> to see it in action on the demo library.
	</EmptyState>
{:else}
	<ul class="inbox">
		{#each data.inbox as t (t.id)}
			<li>
				<span class="dot" aria-hidden="true"></span>
				<span class="meta">
					<span class="title">{t.title}</span>
					<span class="sub">
						{t.artist}{#if t.genre}
							· {t.genre}{/if}
					</span>
				</span>
				<span class="badge">New</span>
			</li>
		{/each}
	</ul>
	<p class="hint">
		Sorting reads each song’s signals (and your local AI model, if one is on) and files it under a
		mood — confident picks go straight to a shelf, the rest wait in Review.
	</p>
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-6);
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
		max-width: 52ch;
	}
	.actions {
		display: flex;
		gap: var(--space-3);
		flex: none;
	}
	.toast {
		background: var(--accent-soft);
		color: var(--accent-ink);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
		font-weight: 600;
		margin: 0 0 var(--space-5);
	}
	.toast a {
		color: inherit;
	}
	.inbox {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	.inbox li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--accent);
		flex: none;
	}
	.meta {
		display: flex;
		flex-direction: column;
	}
	.title {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.sub {
		color: var(--ink-faint);
		font-size: var(--text-xs);
	}
	.badge {
		margin-left: auto;
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		padding: 2px 8px;
		border-radius: var(--radius-pill);
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
	.hint {
		margin-top: var(--space-5);
		color: var(--ink-faint);
		font-size: var(--text-xs);
		max-width: 60ch;
	}
</style>
