<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';

	let { data, form }: { data: PageData; form?: Record<string, number | undefined> } = $props();

	let busy = $state(false);
	const withBusy = () => {
		busy = true;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = false;
		};
	};

	const syncable = $derived(data.plans.filter((p) => p.pendingCount > 0 && !p.belowMinSize));
	const pendingTotal = $derived(syncable.reduce((n, p) => n + p.pendingCount, 0));

	function statusLabel(p: PageData['plans'][number]): { text: string; kind: string } {
		if (p.belowMinSize) return { text: `Too small (needs ${p.minSize})`, kind: 'muted' };
		if (p.pendingCount === 0) return { text: 'Synced', kind: 'ok' };
		return { text: p.status === 'synced' ? 'Update ready' : 'Ready to sync', kind: 'pending' };
	}
</script>

<svelte:head><title>Playlists · Moodshelf</title></svelte:head>

<header class="head">
	<div>
		<h1>Playlists</h1>
		<p>
			One playlist per shelf. Review what will change, then sync once — nothing is written until you
			do.
		</p>
	</div>
	{#if data.seeded && (syncable.length > 0 || data.macTarget)}
		<div class="actions">
			{#if syncable.length > 0}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/sync" use:enhance={withBusy}>
					<Button type="submit" disabled={busy}>
						Sync {syncable.length}
						{syncable.length === 1 ? 'playlist' : 'playlists'} · {pendingTotal}
						{pendingTotal === 1 ? 'change' : 'changes'}
					</Button>
				</form>
			{/if}
			{#if data.macTarget}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/pushMac" use:enhance={withBusy}>
					<Button
						variant={syncable.length > 0 ? 'subtle' : 'primary'}
						type="submit"
						disabled={busy}
					>
						{busy ? 'Pushing…' : 'Push to Apple Music'}
					</Button>
				</form>
			{/if}
		</div>
	{/if}
</header>

{#if form}
	<p class="toast">
		{#if form.pushed !== undefined}
			Pushed {form.pushed}
			{form.pushed === 1 ? 'playlist' : 'playlists'} to Apple Music — {form.pushedTracks} tracks{form.pushSkipped
				? `, ${form.pushSkipped} skipped`
				: ''}.
		{:else}
			Synced {form.synced}
			{form.synced === 1 ? 'playlist' : 'playlists'} — +{form.added} added, −{form.removed} removed{form.skipped
				? `, ${form.skipped} skipped (too small)`
				: ''}.
		{/if}
	</p>
{/if}

{#if !data.seeded}
	<EmptyState
		title="Analyze your library first"
		icon={['M9 18V5l12-2v13', 'M9 18a3 3 0 1 1-3-3', 'M21 16a3 3 0 1 1-3-3']}
	>
		Playlists are built from your mood shelves. Head to the <a href={resolve('/(app)')}>Library</a> and
		analyze your songs, then come back.
	</EmptyState>
{:else}
	<ul class="plists">
		{#each data.plans as p (p.playlistId)}
			<li class="pcard">
				<div class="top">
					<span class="dot" style="background: {p.color ?? 'var(--accent)'}"></span>
					<span class="name">{p.name}</span>
					<span class={['status', statusLabel(p).kind]}>{statusLabel(p).text}</span>
					<span class="count">{p.desired.length} {p.desired.length === 1 ? 'song' : 'songs'}</span>
				</div>

				<div class="diff">
					{#if p.belowMinSize}
						<span class="muted">Needs at least {p.minSize} songs to sync.</span>
					{:else if p.pendingCount === 0}
						<span class="muted">Up to date — nothing to write.</span>
					{:else}
						{#if p.toAdd.length}<span class="add">+{p.toAdd.length} to add</span>{/if}
						{#if p.toRemove.length}<span class="rem">−{p.toRemove.length} to remove</span>{/if}
						{#if p.unchangedCount}<span class="muted">{p.unchangedCount} unchanged</span>{/if}
					{/if}
					{#if p.desired.length > 0}
						<a
							class="export"
							href={resolve('/(app)/api/playlists/[id]/export', { id: p.playlistId })}
							download
						>
							Export .m3u
						</a>
					{/if}
				</div>

				{#if p.toAdd.length || p.toRemove.length}
					<details class="preview">
						<summary>Preview changes</summary>
						<ul>
							{#each p.toAdd as t (t.id)}
								<li>
									<span class="pm add">+</span>
									{t.title} <span class="muted">— {t.artist}</span>
								</li>
							{/each}
							{#each p.toRemove as t (t.id)}
								<li>
									<span class="pm rem">−</span>
									{t.title} <span class="muted">— {t.artist}</span>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
			</li>
		{/each}
	</ul>

	{#if data.recentOps.length > 0}
		<section class="log">
			<h2>Recent syncs</h2>
			<ul>
				{#each data.recentOps as op (op.id)}
					<li>
						<span class={['tag', op.status]}>{op.status}</span>
						<span class="opname">{op.target}</span>
						{#if op.error}<span class="muted">— {op.error}</span>{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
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
		flex-wrap: wrap;
		justify-content: flex-end;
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
	.plists {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.pcard {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		padding: var(--space-4) var(--space-5);
	}
	.top {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		flex: none;
	}
	.name {
		font-weight: 600;
		font-size: var(--text-base);
	}
	.status {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		padding: 2px 8px;
		border-radius: var(--radius-pill);
	}
	.status.ok {
		background: color-mix(in srgb, var(--mood-chill) 20%, var(--bg));
		color: var(--ink-soft);
	}
	.status.pending {
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
	.status.muted {
		background: var(--bg-sunken);
		color: var(--ink-faint);
	}
	.count {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: var(--text-xs);
		font-weight: 600;
	}
	.diff {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-3);
		font-size: var(--text-sm);
		font-weight: 600;
		flex-wrap: wrap;
	}
	.add {
		color: var(--mood-happy, var(--accent-ink));
	}
	.rem {
		color: var(--mood-sad, var(--ink-soft));
	}
	.muted {
		color: var(--ink-faint);
		font-weight: 400;
	}
	.export {
		margin-left: auto;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
		text-decoration: none;
	}
	.export:hover {
		text-decoration: underline;
	}
	.preview {
		margin-top: var(--space-3);
	}
	.preview summary {
		cursor: pointer;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-soft);
	}
	.preview ul {
		list-style: none;
		margin: var(--space-3) 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: var(--text-sm);
	}
	.pm {
		display: inline-block;
		width: 1em;
		font-weight: 700;
	}
	.pm.add {
		color: var(--mood-happy, var(--accent-ink));
	}
	.pm.rem {
		color: var(--mood-sad, var(--ink-soft));
	}
	.log {
		margin-top: var(--space-8);
	}
	.log h2 {
		font-size: var(--text-lg);
		margin: 0 0 var(--space-3);
	}
	.log ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		font-size: var(--text-sm);
	}
	.log li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.tag {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		padding: 2px 7px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		color: var(--ink-soft);
	}
	.tag.done {
		background: color-mix(in srgb, var(--mood-chill) 20%, var(--bg));
	}
	.tag.skipped {
		background: var(--bg-sunken);
		color: var(--ink-faint);
	}
	.opname {
		font-weight: 600;
	}
</style>
