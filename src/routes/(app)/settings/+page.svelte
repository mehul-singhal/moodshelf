<script lang="ts">
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import LocalAiPanel from '#lib/components/LocalAiPanel.svelte';
	import EnrichPanel from '#lib/components/EnrichPanel.svelte';
	import Button from '#lib/components/Button.svelte';
	import { enhance } from '$app/forms';
	import type { PageData, ActionData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function fmtDate(ts: number | null): string {
		return ts ? new Date(ts).toLocaleDateString() : 'never';
	}
</script>

<svelte:head><title>Settings · Moodshelf</title></svelte:head>

<header class="head">
	<h1>Settings</h1>
</header>

<section class="card">
	<div class="card-head">
		<h2>Appearance</h2>
		<p>Paper by day, dusk by night. Auto follows your system.</p>
	</div>
	<ThemeToggle />
</section>

{#if data.ai}
	<LocalAiPanel ai={data.ai} {form} />
{/if}

<section class="card">
	<div class="card-head">
		<h2>Sources</h2>
		<p>
			Where your songs come from. Reading a library is safe; writing playlists back always waits for
			your confirmation.
		</p>
	</div>

	{#if form?.synced}
		<p class="synced">
			Synced — {form.added} new {form.added === 1 ? 'song' : 'songs'} added of {form.total} in the library.
		</p>
	{:else if form?.syncError}
		<p class="sync-error">{form.syncError}</p>
	{/if}

	{#if data.connections.length > 0}
		<ul class="sources">
			{#each data.connections as c (c.id)}
				<li>
					<span class="meta">
						<span class="sname">{c.displayName} <span class="tag">{c.providerType}</span></span>
						<span class="sub">{c.trackCount} songs · last synced {fmtDate(c.lastSyncAt)}</span>
					</span>
					{#if c.resyncable}
						<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
						<form method="POST" action="?/resync" use:enhance>
							<input type="hidden" name="type" value={c.providerType} />
							<Button variant="subtle" type="submit">Re-sync</Button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.sources.length > 0}
		<div class="connect">
			<h3>Add a source</h3>
			{#each data.sources as s (s.type)}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/connectSource" use:enhance class="connect-row">
					<input type="hidden" name="type" value={s.type} />
					<span class="meta">
						<span class="sname">{s.displayName}</span>
						{#if s.localOnly}<span class="sub">
								Runs locally on this machine — nothing leaves it.
							</span>{/if}
					</span>
					<Button type="submit">Connect & sync</Button>
				</form>
			{/each}
		</div>
	{:else if data.connections.length === 0}
		<p class="muted">
			No sources available here. Run <code>npm run seed:demo</code> to load the demo library.
		</p>
	{/if}
</section>

{#if data.seeded}
	<section class="card">
		<div class="card-head">
			<h2>Auto-sort confidence</h2>
			<p>
				How sure the engine must be to shelve a song on its own. Lower means fewer songs wait in
				Review — but more best-guesses (songs without lyrics get a rough genre guess). Changing this
				re-shelves instantly, no re-analysis.
			</p>
		</div>
		{#if form?.autoSortSaved}<p class="synced">
				Re-shelved — check the Review tab for the new count.
			</p>{/if}
		<div class="levels">
			{#each [{ v: 0.55, label: 'Strict', desc: 'Only near-certain songs auto-sort. Biggest Review pile, fewest mistakes.' }, { v: 0.45, label: 'Balanced', desc: 'A clearly-leading mood auto-sorts. Recommended.' }, { v: 0.35, label: 'Adventurous', desc: 'Best-guess almost everything. Tiny Review — but weak/no-lyrics songs get a rough guess.' }] as lvl (lvl.v)}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/setAutoSort" use:enhance>
					<input type="hidden" name="value" value={lvl.v} />
					<button
						class={['level', Math.abs(data.autoSort - lvl.v) < 0.03 && 'active']}
						type="submit"
					>
						<span class="lname">
							{lvl.label}{#if Math.abs(data.autoSort - lvl.v) < 0.03}
								· current{/if}
						</span>
						<span class="ldesc">{lvl.desc}</span>
					</button>
				</form>
			{/each}
		</div>
	</section>

	<EnrichPanel hasLastfmKey={data.hasLastfmKey} enrichable={data.enrichable} {form} />
{/if}

<style>
	.head {
		margin-bottom: var(--space-6);
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.card {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: var(--space-6);
		margin-bottom: var(--space-5);
		max-width: 620px;
	}
	.card-head {
		margin-bottom: var(--space-4);
	}
	h2 {
		font-size: var(--text-lg);
		margin: 0;
	}
	.card-head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
		line-height: 1.6;
	}
	.muted {
		color: var(--ink-faint);
		font-size: var(--text-sm);
	}
	.tag {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
		background: var(--accent-soft);
		border-radius: var(--radius-pill);
		padding: 1px 8px;
		margin-left: var(--space-1);
	}
	code {
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 2px 6px;
		font-size: 0.9em;
	}
	.synced {
		background: var(--accent-soft);
		color: var(--accent-ink);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
		font-weight: 600;
		margin: 0 0 var(--space-4);
	}
	.sync-error {
		background: color-mix(in srgb, var(--mood-sad) 20%, var(--bg));
		color: var(--ink);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
		margin: 0 0 var(--space-4);
	}
	.sources {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	.sources li,
	.connect-row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
	}
	.meta {
		display: flex;
		flex-direction: column;
	}
	.sname {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.sub {
		color: var(--ink-faint);
		font-size: var(--text-xs);
	}
	.sources form,
	.connect-row :global(button) {
		margin-left: auto;
	}
	.connect {
		margin-top: var(--space-5);
	}
	.connect h3 {
		font-size: var(--text-sm);
		margin: 0 0 var(--space-3);
	}
	.connect-row {
		margin-top: var(--space-2);
	}
	.levels {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	.level {
		width: 100%;
		text-align: left;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		background: var(--bg);
		color: var(--ink);
		cursor: pointer;
		font: inherit;
	}
	.level:hover {
		border-color: var(--border-strong);
	}
	.level.active {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.lname {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.ldesc {
		font-size: var(--text-xs);
		color: var(--ink-soft);
		line-height: 1.5;
	}
</style>
