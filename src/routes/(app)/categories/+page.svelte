<script lang="ts">
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Button from '#lib/components/Button.svelte';
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let showForm = $state(false);
</script>

<svelte:head><title>Categories · Moodshelf</title></svelte:head>

<header class="head">
	<div>
		<h1>Categories</h1>
		<p>Your shelves — a mood, or a mood crossed with a filter like “Chill + Hindi”.</p>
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
		<form class="new" method="POST" action="?/create" use:enhance>
			<div class="row">
				<label>
					<span>Name</span>
					<input name="name" placeholder="e.g. Chill + Hindi" required />
				</label>
				<label>
					<span>Base mood</span>
					<select name="mood">
						{#each data.moods as m (m.key)}<option value={m.key}>{m.label}</option>{/each}
					</select>
				</label>
				<label>
					<span>Language filter (optional)</span>
					<input name="language" placeholder="e.g. hindi" />
				</label>
			</div>
			<Button type="submit">Create shelf</Button>
		</form>
	{/if}

	{#each data.groups as group (group.id)}
		<section class="group">
			<h2>{group.name}</h2>
			<div class="grid">
				{#each group.categories as cat (cat.id)}
					<a class="card" href={resolve('/(app)/categories/[id]', { id: cat.id })}>
						<span class="dot" style="background: {cat.color ?? 'var(--accent)'}"></span>
						<span class="name">{cat.name}</span>
						<span class="count">{cat.count}</span>
					</a>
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
	.new .row {
		display: flex;
		gap: var(--space-4);
		flex-wrap: wrap;
	}
	.new label {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-soft);
		flex: 1;
		min-width: 160px;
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
	.group {
		margin-bottom: var(--space-8);
	}
	.group h2 {
		font-size: var(--text-lg);
		margin: 0 0 var(--space-4);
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
