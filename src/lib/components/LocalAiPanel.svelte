<script lang="ts">
	import Button from './Button.svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import type { AiOverview } from '../server/ai/status';

	interface Props {
		ai: AiOverview;
		/** The last form action result (for the premium verify step). */
		form: { verified?: boolean; models?: string[]; keyError?: string } | null;
	}
	let { ai, form }: Props = $props();

	let showPremium = $state(false);
	// modelName -> { percent, status } while a download is in flight.
	let pulls = $state<Record<string, { percent: number; status: string }>>({});

	const installedNames = $derived(new Set(ai.installed.map((m) => m.name)));
	const toInstall = $derived(ai.recommended.filter((r) => !installedNames.has(r.name)));

	const installCmd: Record<string, string> = {
		darwin: 'brew install ollama',
		linux: 'curl -fsSL https://ollama.com/install.sh | sh',
		win32: 'Download the installer from ollama.com/download'
	};

	function fmtGb(bytes: number): string {
		return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
	}

	async function download(model: string) {
		pulls = { ...pulls, [model]: { percent: 0, status: 'starting' } };
		try {
			const res = await fetch('/api/ai/pull', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ model })
			});
			if (!res.body) throw new Error('no stream');
			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() ?? '';
				for (const line of lines) {
					if (!line.trim()) continue;
					const obj = JSON.parse(line) as { percent?: number; status: string };
					pulls = {
						...pulls,
						[model]: { percent: obj.percent ?? pulls[model]?.percent ?? 0, status: obj.status }
					};
				}
			}
		} catch {
			pulls = { ...pulls, [model]: { percent: 0, status: 'error' } };
			return;
		}
		const next = { ...pulls };
		delete next[model];
		pulls = next;
		await invalidateAll(); // refresh the installed-models list
	}
</script>

<section class="card">
	<div class="card-head">
		<h2>Local AI</h2>
		<p>
			Optional and private. A model reads lyrics to sense mood — nothing leaves your machine, and
			the app works fully without it.
		</p>
	</div>

	<!-- Active state -->
	<div class="active">
		<span class={['dot', ai.activeLabel && 'on']} aria-hidden="true"></span>
		{#if ai.activeLabel}
			<span>Using <strong>{ai.activeLabel}</strong></span>
			<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
			<form method="POST" action="?/turnOff" use:enhance>
				<button class="link" type="submit">Turn off</button>
			</form>
		{:else}
			<span class="muted">AI is off — the engine uses tags, genre, lyrics & behavior.</span>
		{/if}
	</div>

	{#if !ai.ollama.running}
		<!-- Guided install -->
		<div class="block">
			<h3>Install Ollama to run a local model</h3>
			<p class="muted">
				Ollama runs the model on your computer, for free. Install it, then re-check.
			</p>
			<pre>{installCmd[ai.platform] ?? installCmd.linux}</pre>
			<Button variant="subtle" onclick={() => invalidateAll()}>Check again</Button>
		</div>
	{:else}
		<!-- Installed models -->
		<div class="block">
			<h3>Your models</h3>
			{#if ai.installed.length === 0}
				<p class="muted">No models yet. Download a recommended one below.</p>
			{:else}
				<ul class="models">
					{#each ai.installed as m (m.name)}
						<li>
							<span class="mname">{m.name}</span>
							<span class="badge {m.status}">{m.status}</span>
							{#if m.reason}<span class="muted reason">{m.reason}</span>{/if}
							<span class="size">{fmtGb(m.sizeBytes)}</span>
							{#if m.status === 'unusable'}
								<button class="use" disabled>Can’t use</button>
							{:else if ai.activeLabel === m.name}
								<span class="in-use">In use</span>
							{:else}
								<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
								<form method="POST" action="?/useLocal" use:enhance>
									<input type="hidden" name="model" value={m.name} />
									<button class="use" type="submit">Use</button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		<!-- Recommended to download -->
		{#if toInstall.length > 0}
			<div class="block">
				<h3>Download a model</h3>
				<p class="muted choose-hint">
					Bigger models read mood more accurately but need more disk space and RAM. If unsure, pick
					the default — it's the best balance for most machines.
				</p>
				<ul class="models">
					{#each toInstall as r (r.name)}
						<li>
							<span class="mname">{r.label}</span>
							<span class="why">{r.why}</span>
							<span class={['badge', 'tier', r.default && 'is-default']}>
								{r.default ? 'Default' : r.tier}
							</span>
							<span class="size">{r.sizeGb} GB · needs ~{r.ramGb} GB RAM</span>
							{#if pulls[r.name]}
								<span class="progress">
									<span class="bar" style="width: {pulls[r.name].percent}%"></span>
									<span class="plabel">{pulls[r.name].status} {pulls[r.name].percent}%</span>
								</span>
							{:else}
								<button class="use" onclick={() => download(r.name)}>Download</button>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	{/if}

	<!-- Premium (BYO key) -->
	<div class="block">
		<button class="disclosure" onclick={() => (showPremium = !showPremium)}>
			{showPremium ? '▾' : '▸'} Use a cloud model (advanced)
		</button>
		{#if showPremium}
			<p class="muted">
				Bring your own API key for a paid model (OpenAI, or OpenRouter for Claude/GPT/Gemini). Your
				key stays on this machine and is sent only to that provider. It costs you per use.
			</p>

			{#if ai.hasApiKey}
				<p class="keyline">Key saved: <code>{ai.maskedKey}</code></p>
			{/if}

			<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
			<form method="POST" action="?/verifyKey" class="keyform" use:enhance>
				<label>
					<span>Base URL</span>
					<input
						name="baseUrl"
						placeholder="https://openrouter.ai/api/v1"
						value={ai.config.baseUrl ?? ''}
					/>
				</label>
				<label>
					<span>API key</span>
					<input name="apiKey" type="password" placeholder="sk-…" />
				</label>
				<Button variant="subtle" type="submit">Verify</Button>
			</form>
			{#if form?.keyError}<p class="err">{form.keyError}</p>{/if}

			{#if form?.verified && form.models}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/useCloud" class="keyform" use:enhance>
					<label>
						<span>Model</span>
						<select name="model">
							{#each form.models as m (m)}<option value={m}>{m}</option>{/each}
						</select>
					</label>
					<Button type="submit">Use this model</Button>
				</form>
			{/if}

			{#if ai.hasApiKey}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/removeKey" use:enhance>
					<button class="link" type="submit">Remove key</button>
				</form>
			{/if}
		{/if}
	</div>
</section>

<style>
	.card {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: var(--space-6);
		margin-bottom: var(--space-5);
		max-width: 680px;
	}
	.card-head {
		margin-bottom: var(--space-4);
	}
	h2 {
		font-size: var(--text-lg);
		margin: 0;
	}
	h3 {
		font-size: var(--text-base);
		margin: 0 0 var(--space-2);
	}
	.card-head p {
		color: var(--ink-soft);
		margin: var(--space-2) 0 0;
		line-height: 1.6;
	}
	.active {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) 0;
		border-bottom: 1px solid var(--border);
		margin-bottom: var(--space-4);
		font-size: var(--text-sm);
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--ink-faint);
		flex: none;
	}
	.dot.on {
		background: var(--mood-focus);
	}
	.block {
		margin-bottom: var(--space-5);
	}
	.muted {
		color: var(--ink-faint);
		font-size: var(--text-xs);
	}
	pre {
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: var(--space-3);
		font-size: var(--text-xs);
		overflow-x: auto;
		margin: var(--space-2) 0 var(--space-3);
	}
	.models {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	.models li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
		padding: var(--space-2) var(--space-3);
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
	}
	.mname {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.badge {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		padding: 2px 7px;
		border-radius: var(--radius-pill);
	}
	.badge.recommended {
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
	.badge.usable {
		background: color-mix(in srgb, var(--mood-chill) 18%, var(--bg));
		color: var(--ink-soft);
	}
	.badge.unusable {
		background: color-mix(in srgb, var(--mood-sad) 18%, var(--bg));
		color: var(--ink-soft);
	}
	.badge.tier {
		background: color-mix(in srgb, var(--mood-chill) 20%, var(--bg));
		color: var(--ink-soft);
	}
	.badge.tier.is-default {
		background: var(--accent-soft);
		color: var(--accent-ink);
	}
	.choose-hint {
		margin: calc(var(--space-1) * -1) 0 var(--space-3);
		font-size: var(--text-xs);
	}
	.why {
		order: 10;
		flex-basis: 100%;
		color: var(--ink-soft);
		font-size: var(--text-xs);
		line-height: 1.45;
	}
	.reason {
		flex: 1;
	}
	.size {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: var(--text-xs);
	}
	.use {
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
	.use:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.in-use {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
	}
	.progress {
		position: relative;
		min-width: 160px;
		height: 20px;
		border-radius: var(--radius-pill);
		background: var(--bg-sunken);
		overflow: hidden;
	}
	.bar {
		position: absolute;
		inset: 0 auto 0 0;
		background: var(--accent);
		transition: width 200ms ease;
	}
	.plabel {
		position: relative;
		font-size: 10px;
		font-weight: 600;
		line-height: 20px;
		padding-left: 8px;
		color: var(--ink);
		mix-blend-mode: difference;
	}
	.disclosure {
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		background: none;
		border: none;
		color: var(--accent-ink);
		cursor: pointer;
		padding: 0;
	}
	.keyform {
		display: flex;
		gap: var(--space-3);
		align-items: flex-end;
		flex-wrap: wrap;
		margin: var(--space-3) 0;
	}
	.keyform label {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-soft);
		flex: 1;
		min-width: 160px;
	}
	.keyform input,
	.keyform select {
		font: inherit;
		font-size: var(--text-sm);
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg);
		color: var(--ink);
	}
	.keyline {
		font-size: var(--text-sm);
		color: var(--ink-soft);
	}
	.err {
		color: var(--mood-sad);
		font-size: var(--text-xs);
	}
	.link {
		font: inherit;
		font-size: var(--text-xs);
		background: none;
		border: none;
		color: var(--ink-faint);
		text-decoration: underline;
		cursor: pointer;
		padding: 0;
	}
	code {
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 2px 6px;
		font-size: 0.9em;
	}
</style>
