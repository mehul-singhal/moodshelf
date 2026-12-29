<script lang="ts">
	import Button from '#lib/components/Button.svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';

	interface Props {
		hasLastfmKey: boolean;
		enrichable: number;
		/** Action result (shared settings form prop). */
		form?: { lastfmOk?: boolean; lastfmError?: string; lastfmRemoved?: boolean } | null;
	}
	let { hasLastfmKey, enrichable, form }: Props = $props();

	let running = $state(false);
	let phase = $state('');
	let done = $state(0);
	let total = $state(0);
	let lyricsFound = $state(0);
	let tagsFound = $state(0);
	let errored = $state('');

	const percent = $derived(total > 0 ? Math.round((done / total) * 100) : 0);

	async function enrich() {
		running = true;
		errored = '';
		phase = 'enrich';
		try {
			const res = await fetch('/api/enrich', { method: 'POST' });
			if (!res.body) throw new Error('No stream');
			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buf = '';
			for (;;) {
				const { value, done: streamDone } = await reader.read();
				if (streamDone) break;
				buf += decoder.decode(value, { stream: true });
				const lines = buf.split('\n');
				buf = lines.pop() ?? '';
				for (const line of lines) {
					if (!line.trim()) continue;
					const p = JSON.parse(line) as {
						phase?: string;
						error?: string;
						done?: number;
						total?: number;
						lyricsFound?: number;
						tagsFound?: number;
					};
					if (p.phase) phase = p.phase;
					if (p.phase === 'error') errored = p.error ?? 'Enrichment failed';
					if (typeof p.done === 'number') done = p.done;
					if (typeof p.total === 'number') total = p.total;
					if (typeof p.lyricsFound === 'number') lyricsFound = p.lyricsFound;
					if (typeof p.tagsFound === 'number') tagsFound = p.tagsFound;
				}
			}
		} catch (e) {
			errored = e instanceof Error ? e.message : 'Enrichment failed';
		} finally {
			running = false;
			await invalidateAll();
		}
	}
</script>

<section class="card">
	<div class="card-head">
		<h2>Enrich signals</h2>
		<p>
			Fetch lyrics and crowd tags so moods are read from how songs actually sound and what listeners
			feel — not just genre.
		</p>
	</div>

	<div class="block">
		<span class="dot on"></span>
		<span class="meta">
			<span class="sname">Lyrics — LRCLIB</span>
			<span class="sub">
				Free, no account. Nothing about you is sent — only each song’s title and artist.
			</span>
		</span>
		<span class="ok">Ready</span>
	</div>

	<div class="block">
		<span class={['dot', hasLastfmKey && 'on']}></span>
		<span class="meta">
			<span class="sname">Crowd tags — Last.fm</span>
			<span class="sub">
				{#if hasLastfmKey}Connected.{:else}Optional — crowd tags now require a paid Last.fm Pro
					account. You can skip this: lyrics and local AI already carry mood.{/if}
			</span>
		</span>
		{#if hasLastfmKey}
			<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
			<form method="POST" action="?/removeLastfm" use:enhance>
				<Button variant="subtle" type="submit">Remove</Button>
			</form>
		{/if}
	</div>

	{#if !hasLastfmKey}
		<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
		<form method="POST" action="?/verifyLastfm" use:enhance class="keyrow">
			<input name="apiKey" type="password" placeholder="Last.fm API key" autocomplete="off" />
			<Button variant="subtle" type="submit">Connect</Button>
			<a
				class="getkey"
				href="https://www.last.fm/api/account/create"
				target="_blank"
				rel="noreferrer noopener"
			>
				Get a key (needs Pro) ↗
			</a>
		</form>
		{#if form?.lastfmError}<p class="err">{form.lastfmError}</p>{/if}
	{/if}

	<div class="enrich">
		{#if running}
			<div class="progress">
				<span class="bar" style="width: {phase === 'analyzing' ? 100 : percent}%"></span>
				<span class="plabel">
					{#if phase === 'analyzing'}Re-sorting your library…{:else}Enriching {done}/{total} · {lyricsFound}
						lyrics{#if tagsFound}, {tagsFound} tagged{/if}{/if}
				</span>
			</div>
		{:else if enrichable > 0}
			<Button onclick={enrich}>Enrich {enrichable} {enrichable === 1 ? 'song' : 'songs'}</Button>
			<span class="sub">You can leave and come back — it resumes where it left off.</span>
		{:else}
			<span class="sub">
				Everything’s enriched. New songs will be picked up after the next sync.
			</span>
		{/if}
		{#if errored}<p class="err">{errored}</p>{/if}
	</div>
</section>

<style>
	.card {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: var(--space-6);
		margin-bottom: var(--space-5);
	}
	.card-head {
		margin-bottom: var(--space-4);
	}
	.card-head h2 {
		font-size: var(--text-lg);
		margin: 0;
	}
	.card-head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
		max-width: 60ch;
		font-size: var(--text-sm);
	}
	.block {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		margin-bottom: var(--space-2);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--ink-faint);
		flex: none;
	}
	.dot.on {
		background: var(--accent);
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
	.ok {
		margin-left: auto;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
	}
	.block form {
		margin-left: auto;
	}
	.keyrow {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: var(--space-2) 0;
	}
	.keyrow input {
		font: inherit;
		font-size: var(--text-sm);
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg);
		color: var(--ink);
		flex: 1;
		min-width: 0;
	}
	.getkey {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
		text-decoration: none;
		white-space: nowrap;
	}
	.enrich {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-4);
		flex-wrap: wrap;
	}
	.err {
		color: var(--mood-sad, var(--ink));
		font-size: var(--text-xs);
		margin: var(--space-2) 0 0;
		flex-basis: 100%;
	}
	.progress {
		position: relative;
		flex: 1;
		min-width: 220px;
		height: 24px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		overflow: hidden;
	}
	.bar {
		position: absolute;
		inset: 0 auto 0 0;
		background: var(--accent-soft);
		transition: width var(--transition-fast);
	}
	.plabel {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink);
	}
</style>
