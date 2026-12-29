<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import { specToRow, type RuleRowSpec } from '../../../lib/presets';
	import type { MoodDimension } from '../../../lib/moods';
	import type { PageData } from './$types';

	let { data, form }: { data: PageData; form: import('./$types').ActionData } = $props();
	let showForm = $state(false);

	type NumOp = 'gte' | 'lte';
	type TextOp = 'equals' | 'contains';
	type Cond =
		| { kind: 'mood'; mood: MoodDimension }
		| { kind: 'mood_score'; mood: MoodDimension; op: NumOp; value: number }
		| { kind: 'valence'; op: NumOp; value: number }
		| { kind: 'energy'; op: NumOp; value: number }
		| { kind: 'text'; field: 'language' | 'genre' | 'artist'; op: TextOp; value: string };

	let name = $state('');
	let conditions = $state<Cond[]>([]);

	const firstMood = (): MoodDimension => data.moods[0]?.key ?? 'happy';

	function addCondition(kind: string) {
		if (!kind) return;
		switch (kind) {
			case 'mood':
				conditions.push({ kind: 'mood', mood: firstMood() });
				break;
			case 'mood_score':
				conditions.push({ kind: 'mood_score', mood: firstMood(), op: 'gte', value: 0.3 });
				break;
			case 'valence':
				conditions.push({ kind: 'valence', op: 'gte', value: 0.6 });
				break;
			case 'energy':
				conditions.push({ kind: 'energy', op: 'gte', value: 0.5 });
				break;
			case 'language':
			case 'genre':
			case 'artist':
				conditions.push({ kind: 'text', field: kind, op: 'contains', value: '' });
				break;
		}
	}

	function removeCondition(i: number) {
		conditions.splice(i, 1);
	}

	function encode(c: Cond): RuleRowSpec {
		switch (c.kind) {
			case 'mood':
				return specToRow({ field: 'mood', mood: c.mood });
			case 'mood_score':
				return specToRow({ field: 'mood_score', mood: c.mood, op: c.op, value: c.value });
			case 'valence':
				return specToRow({ field: 'valence', op: c.op, value: c.value });
			case 'energy':
				return specToRow({ field: 'energy', op: c.op, value: c.value });
			case 'text':
				return { field: c.field, operator: c.op, value: c.value.trim().toLowerCase() };
		}
	}

	const conditionsJson = $derived(JSON.stringify(conditions.map(encode)));
	const canCreate = $derived(name.trim().length > 0 && conditions.length > 0);

	function resetForm() {
		name = '';
		conditions = [];
		showForm = false;
	}
</script>

<svelte:head><title>Categories · Moodshelf</title></svelte:head>

<header class="head">
	<div>
		<h1>Categories</h1>
		<p>Your shelves — moods, or richer blends of mood strength, feel, and filters.</p>
	</div>
	{#if data.seeded}
		<Button variant="subtle" onclick={() => (showForm = !showForm)}>
			{showForm ? 'Cancel' : 'New category'}
		</Button>
	{/if}
</header>

{#if !data.seeded}
	<EmptyState title="Analyze your library first" icon={['M12 3v18', 'M3 12h18']}>
		Categories fill up once the mood engine has run. Head to the <a href={resolve('/(app)')}>
			Library
		</a> and analyze your songs, then come back.
	</EmptyState>
{:else}
	{#if showForm}
		<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
		<form
			class="new"
			method="POST"
			action="?/create"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') resetForm();
					await update();
				};
			}}
		>
			<label class="field">
				<span>Name</span>
				<input name="name" bind:value={name} placeholder="e.g. Late-night drive" required />
			</label>

			<div class="conds">
				<span class="conds-label">Conditions <em>(a song must match all of them)</em></span>
				{#if conditions.length === 0}
					<p class="empty">No conditions yet — add one below.</p>
				{/if}
				{#each conditions as c, i (i)}
					<div class="cond">
						{#if c.kind === 'mood'}
							<span class="lead">Top mood is</span>
							<select bind:value={c.mood}>
								{#each data.moods as m (m.key)}<option value={m.key}>{m.label}</option>{/each}
							</select>
						{:else if c.kind === 'mood_score'}
							<span class="lead">Has mood</span>
							<select bind:value={c.mood}>
								{#each data.moods as m (m.key)}<option value={m.key}>{m.label}</option>{/each}
							</select>
							<select bind:value={c.op}>
								<option value="gte">at least</option>
								<option value="lte">at most</option>
							</select>
							<input type="number" min="0" max="1" step="0.05" bind:value={c.value} />
						{:else if c.kind === 'valence' || c.kind === 'energy'}
							<span class="lead">{c.kind === 'valence' ? 'Positivity' : 'Energy'}</span>
							<select bind:value={c.op}>
								<option value="gte">at least</option>
								<option value="lte">at most</option>
							</select>
							<input type="number" min="0" max="1" step="0.05" bind:value={c.value} />
						{:else if c.kind === 'text'}
							<span class="lead">{c.field}</span>
							<select bind:value={c.op}>
								<option value="contains">contains</option>
								<option value="equals">is</option>
							</select>
							<input type="text" bind:value={c.value} placeholder="e.g. hindi" />
						{/if}
						<button type="button" class="remove" onclick={() => removeCondition(i)} aria-label="Remove">
							×
						</button>
					</div>
				{/each}

				<select class="add" value="" onchange={(e) => { addCondition(e.currentTarget.value); e.currentTarget.value = ''; }}>
					<option value="" disabled selected>+ Add condition…</option>
					<option value="mood">Top mood is…</option>
					<option value="mood_score">Has mood (strength)…</option>
					<option value="valence">Positivity (valence)…</option>
					<option value="energy">Energy…</option>
					<option value="language">Language…</option>
					<option value="genre">Genre…</option>
					<option value="artist">Artist…</option>
				</select>
			</div>

			<input type="hidden" name="conditions" value={conditionsJson} />
			{#if form && 'error' in form && form.error}
				<p class="err">{form.error}</p>
			{/if}
			<div>
				<Button type="submit" disabled={!canCreate}>Create shelf</Button>
			</div>
		</form>
	{/if}

	{#if form && 'already' in form && form.already}
		<p class="note">That shelf already exists — reused it instead of adding a duplicate.</p>
	{/if}
	{#if form && 'removed' in form && form.removed}
		<p class="note">Shelf removed.</p>
	{/if}

	<section class="group">
		<h2>Quick shelves</h2>
		<p class="group-sub">
			One-click context shelves built from mood strength and feel. They fill instantly from your
			existing analysis — no re-run needed.
		</p>
		<div class="presets">
			{#each data.presets as p (p.slug)}
				<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
				<form method="POST" action="?/preset" use:enhance>
					<input type="hidden" name="slug" value={p.slug} />
					<button class="preset" type="submit" style="--m: {p.color}">
						<span class="p-emoji">{p.emoji}</span>
						<span class="p-body">
							<span class="p-name">{p.name}</span>
							<span class="p-desc">{p.description}</span>
						</span>
						<span class="p-add">Add</span>
					</button>
				</form>
			{/each}
		</div>
	</section>

	{#each data.groups as group (group.id)}
		<section class="group">
			<h2>{group.name}</h2>
			<div class="grid">
				{#each group.categories as cat (cat.id)}
					<div class="card-wrap">
						<a class="card" href={resolve('/(app)/categories/[id]', { id: cat.id })}>
							<span class="dot" style="background: {cat.color ?? 'var(--accent)'}"></span>
							<span class="name">{cat.name}</span>
							<span class="count">{cat.count}</span>
						</a>
						{#if cat.kind === 'custom'}
							<!-- svelte-ignore action_deprecated (use:enhance is SvelteKit's current API) -->
							<form
								class="del"
								method="POST"
								action="?/remove"
								use:enhance={({ cancel }) => {
									if (
										!window.confirm(
											`Remove “${cat.name}”? This deletes the shelf only — your songs and moods stay put.`
										)
									) {
										cancel();
									}
									return async ({ update }) => {
										await update();
									};
								}}
							>
								<input type="hidden" name="id" value={cat.id} />
								<button type="submit" aria-label="Remove {cat.name}" title="Remove shelf">×</button>
							</form>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/each}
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
	}
	.new {
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		padding: var(--space-5);
		margin-bottom: var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-soft);
		max-width: 360px;
	}
	.new input,
	.new select {
		font: inherit;
		font-size: var(--text-sm);
		padding: 8px 10px;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--bg);
		color: var(--ink);
	}
	.conds {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}
	.conds-label {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-soft);
	}
	.conds-label em {
		font-weight: 400;
		color: var(--ink-faint);
	}
	.empty {
		font-size: var(--text-sm);
		color: var(--ink-faint);
		margin: 0;
	}
	.cond {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex-wrap: wrap;
		background: var(--bg);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: var(--space-2) var(--space-3);
	}
	.cond .lead {
		font-size: var(--text-sm);
		font-weight: 600;
		text-transform: capitalize;
	}
	.cond input[type='number'] {
		width: 72px;
	}
	.remove {
		margin-left: auto;
		font: inherit;
		font-size: var(--text-lg);
		line-height: 1;
		color: var(--ink-faint);
		background: none;
		border: none;
		cursor: pointer;
		padding: 0 4px;
	}
	.remove:hover {
		color: var(--ink);
	}
	.add {
		align-self: flex-start;
		cursor: pointer;
		color: var(--accent-ink) !important;
	}
	.err {
		font-size: var(--text-sm);
		color: #cf5050;
		margin: 0;
	}
	.note {
		font-size: var(--text-sm);
		color: var(--ink-soft);
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: var(--space-2) var(--space-3);
		margin: 0 0 var(--space-5);
	}
	.card-wrap {
		position: relative;
	}
	.del {
		position: absolute;
		top: 6px;
		right: 6px;
	}
	.del button {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		font: inherit;
		font-size: var(--text-md);
		line-height: 1;
		border-radius: 50%;
		border: 1px solid var(--border);
		background: var(--bg);
		color: var(--ink-faint);
		cursor: pointer;
		opacity: 0;
		transition:
			opacity var(--transition-fast),
			color var(--transition-fast),
			border-color var(--transition-fast);
	}
	.card-wrap:hover .del button,
	.del button:focus-visible {
		opacity: 1;
	}
	.del button:hover {
		color: #cf5050;
		border-color: #cf5050;
	}
	.group {
		margin-bottom: var(--space-8);
	}
	.group h2 {
		font-size: var(--text-lg);
		margin: 0 0 var(--space-2);
	}
	.group-sub {
		font-size: var(--text-sm);
		color: var(--ink-soft);
		margin: 0 0 var(--space-4);
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: var(--space-3);
	}
	.presets form {
		display: contents;
	}
	.preset {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		width: 100%;
		text-align: left;
		padding: var(--space-3) var(--space-4);
		background: color-mix(in srgb, var(--m) 8%, var(--bg-raised));
		border: 1px solid var(--border);
		border-left: 3px solid var(--m);
		border-radius: var(--radius-md);
		color: var(--ink);
		cursor: pointer;
		font: inherit;
		transition: border-color var(--transition-fast);
	}
	.preset:hover {
		border-color: var(--m);
	}
	.p-emoji {
		font-size: var(--text-xl);
		flex: none;
	}
	.p-body {
		display: flex;
		flex-direction: column;
		gap: 2px;
		flex: 1;
	}
	.p-name {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.p-desc {
		font-size: var(--text-xs);
		color: var(--ink-soft);
	}
	.p-add {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--accent-ink);
		flex: none;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: var(--space-3);
	}
	.card {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-4);
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		text-decoration: none;
		color: var(--ink);
		transition: border-color var(--transition-fast);
	}
	.card:hover {
		border-color: var(--border-strong);
	}
	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		flex: none;
	}
	.name {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.count {
		margin-left: auto;
		color: var(--ink-faint);
		font-size: var(--text-xs);
		font-weight: 600;
	}
</style>
