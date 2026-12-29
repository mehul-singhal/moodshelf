<script lang="ts">
	import MoodShelf from '#lib/components/MoodShelf.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import { onDestroy } from 'svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	type JobScope = 'all' | 'new' | 'review' | 'reshelve';
	interface AnalyzeRun {
		status: 'running' | 'done' | 'error' | 'cancelled';
		done: number;
		total: number;
		model: string | null;
		error: string | null;
		startedAt: number;
	}
	interface StatusResponse {
		run: AnalyzeRun | null;
	}
	interface StartResponse {
		run?: AnalyzeRun | null;
		needsConfirm?: boolean;
		estimate?: { songs: number; approxTokens: number };
		modelLabel?: string;
	}

	// Seeded from the server (in the effect below) so a reload or another tab resumes the bar.
	let run = $state<AnalyzeRun | null>(null);
	let seeded = false;
	let analyzeError = $state<string | null>(null);
	let confirmInfo = $state<{ songs: number; approxTokens: number; modelLabel: string } | null>(
		null
	);
	let pendingScope = $state<JobScope>('all');

	const analyzing = $derived(run?.status === 'running');
	const percent = $derived(run && run.total > 0 ? Math.round((run.done / run.total) * 100) : 0);
	const etaMin = $derived.by(() => {
		if (!run || run.status !== 'running' || run.done === 0) return 0;
		const elapsed = Date.now() - run.startedAt;
		const remain = (elapsed / run.done) * (run.total - run.done);
		return Math.ceil(remain / 60000);
	});

	let poller: ReturnType<typeof setInterval> | null = null;

	function stopPolling() {
		if (poller) {
			clearInterval(poller);
			poller = null;
		}
	}

	async function pollOnce() {
		try {
			const res = await fetch('/api/analyze', { method: 'GET' });
			const body = (await res.json()) as StatusResponse;
			run = body.run;
			if (!run || run.status !== 'running') {
				stopPolling();
				if (run?.status === 'error') analyzeError = run.error ?? 'Analysis failed.';
				await invalidateAll(); // refresh shelves + counts now that sorting is done
			}
		} catch {
			// Transient fetch error — keep polling; the next tick recovers.
		}
	}

	function startPolling() {
		stopPolling();
		poller = setInterval(() => void pollOnce(), 1500);
	}

	async function runAnalyze(scope: JobScope = 'all', confirm = false) {
		analyzeError = null;
		confirmInfo = null;
		pendingScope = scope;
		try {
			const query = `?scope=${scope}${confirm ? '&confirm=true' : ''}`;
			const res = await fetch(`/api/analyze${query}`, { method: 'POST' });
			const body = (await res.json()) as StartResponse;
			if (body.needsConfirm) {
				confirmInfo = {
					songs: body.estimate?.songs ?? 0,
					approxTokens: body.estimate?.approxTokens ?? 0,
					modelLabel: body.modelLabel ?? 'your model'
				};
				return;
			}
			run = body.run ?? null;
			if (run?.status === 'running') startPolling();
			else await invalidateAll();
		} catch (e) {
			analyzeError = e instanceof Error ? e.message : 'Analysis failed. Please try again.';
		}
	}

	async function cancelAnalyze() {
		try {
			const res = await fetch('/api/analyze', { method: 'DELETE' });
			const body = (await res.json()) as StatusResponse;
			run = body.run;
			if (run?.status !== 'running') {
				stopPolling();
				await invalidateAll();
			}
		} catch {
			// The next poll tick will reflect the cancellation.
		}
	}

	// Seed once from the server's run state, then watch it if one is in progress
	// (covers a reload or a run started in another tab / server-side).
	$effect(() => {
		if (!seeded) {
			seeded = true;
			run = data.analyzeRun ?? null;
		}
		if (run?.status === 'running' && !poller) startPolling();
	});
	onDestroy(stopPolling);
</script>

<svelte:head><title>Library · Moodshelf</title></svelte:head>

<header class="head">
	<div>
		<h1>Your library</h1>
		{#if data.seeded && data.analyzed}
			<p>{data.trackCount} songs, grouped by how they feel.</p>
		{/if}
	</div>
	{#if data.seeded && data.analyzed && !analyzing}
		<Button variant="subtle" onclick={() => runAnalyze('all')}>Re-analyze all</Button>
	{/if}
</header>

{#if !data.seeded}
	<EmptyState title="No music yet" icon={['m16 6 4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16']}>
		Connect your library in <a href={resolve('/(app)/settings')}>Settings → Sources</a> (Apple Music
		on a Mac), or try the 200-song demo with <code>npm run seed:demo</code>.
	</EmptyState>
{:else}
	{#if !data.analyzed && !analyzing && !confirmInfo}
		<EmptyState title="Ready to sort by mood" icon={['M12 3v18', 'M3 12h18']}>
			{data.trackCount} songs are loaded. Analyze them to sort by how they feel — it runs locally, no
			AI required.
			{#snippet action()}
				<Button onclick={() => runAnalyze('all')}>Analyze library</Button>
			{/snippet}
		</EmptyState>
	{/if}

	{#if analyzeError}<p class="analyze-error">{analyzeError}</p>{/if}

	{#if confirmInfo}
		<div class="confirm">
			<p>
				Analyzing with <strong>{confirmInfo.modelLabel}</strong> will send about
				<strong>{confirmInfo.songs}</strong> songs’ lyrics to your cloud model (~{Math.round(
					confirmInfo.approxTokens / 1000
				)}k tokens). This uses your API key and costs money at your model’s rate.
			</p>
			<Button onclick={() => runAnalyze(pendingScope, true)}>Analyze anyway</Button>
		</div>
	{/if}

	{#if run && analyzing}
		<div class="analyzing" role="status" aria-live="polite">
			<div class="aline">
				<span>Analyzing{run.model ? ` with ${run.model}` : ''}…</span>
				<span class="count">
					{run.done.toLocaleString()} / {run.total.toLocaleString()}
					{#if etaMin > 0}· ~{etaMin} min left{/if}
				</span>
			</div>
			<div class="track"><div class="bar" style="width: {percent}%"></div></div>
			<div class="arow">
				<button class="cancel" type="button" onclick={() => void cancelAnalyze()}>Cancel</button>
			</div>
		</div>
	{/if}

	{#if data.analyzed}
		{#if analyzing}
			<p class="stale-note">
				Mood shelves and review counts are hidden while analyzing — they refresh automatically when
				it finishes, so you're never looking at half-updated data.
			</p>
		{:else}
			{#if data.reviewCount > 0 || data.unsortedCount > 0}
				<div class="review-block">
					<a class="banner" href={resolve('/(app)/review')}>
						<span>
							<strong>{data.reviewCount + data.unsortedCount}</strong> songs need your input —
							{data.reviewCount} to review, {data.unsortedCount} unsorted.
						</span>
						<span class="go">Review →</span>
					</a>
					<p class="review-hint">
						Switched models or added lyrics? Re-run AI on just these — far faster than the whole
						library.
						<button class="linkbtn" type="button" onclick={() => void runAnalyze('review')}>
							Re-analyze the Review pile
						</button>
					</p>
				</div>
			{/if}
			{#each data.shelves as shelf (shelf.key)}
				<MoodShelf
					label={shelf.label}
					color={shelf.color}
					count={shelf.count}
					tracks={shelf.tracks}
				/>
			{/each}
		{/if}
	{/if}
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-8);
	}
	.analyze-error {
		background: color-mix(in srgb, var(--mood-sad) 20%, var(--bg));
		color: var(--ink);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
		margin: 0 0 var(--space-4);
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
	}
	.confirm {
		background: var(--accent-soft);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-md);
		padding: var(--space-4);
		margin-bottom: var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		align-items: flex-start;
		max-width: 620px;
	}
	.stale-note {
		color: var(--ink-faint);
		font-size: var(--text-sm);
		line-height: 1.6;
		max-width: 620px;
		margin: 0;
	}
	.confirm p {
		margin: 0;
		font-size: var(--text-sm);
		line-height: 1.6;
	}
	.analyzing {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		padding: var(--space-4);
		margin-bottom: var(--space-6);
		max-width: 620px;
	}
	.aline {
		display: flex;
		justify-content: space-between;
		gap: var(--space-4);
		font-size: var(--text-sm);
		margin-bottom: var(--space-3);
	}
	.aline .count {
		color: var(--ink-soft);
		white-space: nowrap;
	}
	.track {
		height: 8px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		overflow: hidden;
	}
	.arow {
		display: flex;
		justify-content: flex-end;
		margin-top: var(--space-3);
	}
	.cancel {
		font: inherit;
		font-size: var(--text-xs);
		font-weight: 600;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--border-strong);
		background: var(--bg-sunken);
		color: var(--ink);
		cursor: pointer;
	}
	.bar {
		height: 100%;
		background: var(--accent);
		border-radius: var(--radius-pill);
		transition: width 200ms ease;
	}
	.review-block {
		margin-bottom: var(--space-8);
	}
	.banner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		background: var(--accent-soft);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-md);
		padding: var(--space-3) var(--space-4);
		text-decoration: none;
		color: var(--ink);
		font-size: var(--text-sm);
	}
	.banner .go {
		color: var(--accent-ink);
		font-weight: 600;
		white-space: nowrap;
	}
	.banner strong {
		color: var(--accent-ink);
	}
	.review-hint {
		margin: var(--space-2) 0 0;
		font-size: var(--text-xs);
		color: var(--ink-soft);
		line-height: 1.5;
	}
	.linkbtn {
		font: inherit;
		font-size: var(--text-xs);
		font-weight: 600;
		background: none;
		border: none;
		padding: 0;
		color: var(--accent-ink);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
