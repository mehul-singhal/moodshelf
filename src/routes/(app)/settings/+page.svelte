<script lang="ts">
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import AiStatusIndicator from '#lib/components/AiStatusIndicator.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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

<section class="card">
	<div class="card-head">
		<h2>Local AI</h2>
		<p>
			Optional, private, and off by default. A local model (via Ollama) can read lyrics and sense
			mood — nothing leaves your machine, and the app works fully without it.
		</p>
	</div>
	<div class="ai-row">
		<AiStatusIndicator status="off" />
		<span class="muted">Not set up</span>
	</div>
	<ul class="coming">
		<li>Detect Ollama and list the models you already have.</li>
		<li>Install a suggested model from here — with its size and memory need shown first.</li>
		<li>Pick any usable model; unusable ones are shown but disabled, with the reason.</li>
		<li>Free local models by default; premium cloud models appear only if you add your own key.</li>
	</ul>
	<p class="note">Full in-app setup arrives in an upcoming update (Milestone 3).</p>
</section>

<section class="card">
	<div class="card-head">
		<h2>Library</h2>
		<p>Where your songs come from.</p>
	</div>
	{#if data.seeded}
		<dl class="stats">
			<div><dt>Songs</dt><dd>{data.trackCount}</dd></div>
			{#each data.connections as c (c.displayName)}
				<div>
					<dt>{c.displayName} <span class="tag">{c.providerType}</span></dt>
					<dd>last synced {fmtDate(c.lastSyncAt)}</dd>
				</div>
			{/each}
		</dl>
	{:else}
		<p class="muted">No library yet. Run <code>npm run seed:demo</code> to load the demo.</p>
	{/if}
</section>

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
	.ai-row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}
	.muted {
		color: var(--ink-faint);
		font-size: var(--text-sm);
	}
	.coming {
		margin: 0 0 var(--space-4);
		padding-left: var(--space-5);
		color: var(--ink-soft);
		font-size: var(--text-sm);
		line-height: 1.8;
	}
	.note {
		margin: 0;
		font-size: var(--text-xs);
		color: var(--ink-faint);
	}
	.stats {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.stats div {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--space-4);
		border-bottom: 1px solid var(--border);
		padding-bottom: var(--space-2);
	}
	dt {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	dd {
		margin: 0;
		color: var(--ink-soft);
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
</style>
