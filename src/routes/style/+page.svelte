<script lang="ts">
	import Button from '#lib/components/Button.svelte';
	import Card from '#lib/components/Card.svelte';
	import Chip from '#lib/components/Chip.svelte';
	import SearchInput from '#lib/components/SearchInput.svelte';
	import ConfidenceBar from '#lib/components/ConfidenceBar.svelte';
	import TrackCard from '#lib/components/TrackCard.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { MOODS } from '../../lib/moods';

	const surfaces = [
		{ name: 'bg', token: '--bg' },
		{ name: 'bg-sunken', token: '--bg-sunken' },
		{ name: 'bg-raised', token: '--bg-raised' },
		{ name: 'accent', token: '--accent' },
		{ name: 'accent-soft', token: '--accent-soft' },
		{ name: 'ink', token: '--ink' }
	];

	const type = [
		{ name: 'Display / 2xl', size: 'var(--text-2xl)', serif: true },
		{ name: 'Heading / xl', size: 'var(--text-xl)', serif: true },
		{ name: 'Title / lg', size: 'var(--text-lg)', serif: true },
		{ name: 'Body / base', size: 'var(--text-base)', serif: false },
		{ name: 'Small / sm', size: 'var(--text-sm)', serif: false }
	];

	let query = $state('');
</script>

<svelte:head><title>Moodshelf — Style guide</title></svelte:head>

<div class="page">
	<header class="head">
		<div class="brand"><span class="logo"></span> Moodshelf</div>
		<ThemeToggle />
	</header>
	<p class="lede">
		Design system — <strong>Paper &amp; Dusk</strong>. Switch the theme above; everything re-themes
		from CSS tokens.
	</p>

	<section>
		<h2>Colour</h2>
		<div class="swatches">
			{#each surfaces as s (s.token)}
				<div class="swatch">
					<span class="chipbox" style="background: var({s.token})"></span>
					<code>{s.name}</code>
				</div>
			{/each}
		</div>
		<h3>Moods</h3>
		<div class="row">
			{#each MOODS as m (m.key)}
				<Chip color={m.color}>{m.label}</Chip>
			{/each}
		</div>
	</section>

	<section>
		<h2>Typography</h2>
		<div class="typestack">
			{#each type as t (t.name)}
				<div class="typerow">
					<span class="typelabel">{t.name}</span>
					<span
						style="font-size: {t.size}; font-family: {t.serif
							? 'var(--font-serif)'
							: 'var(--font-sans)'}"
					>
						Your library by mood
					</span>
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h2>Buttons</h2>
		<div class="row">
			<Button>Make a playlist</Button>
			<Button variant="subtle">Review</Button>
			<Button variant="ghost">Skip</Button>
			<Button disabled>Disabled</Button>
		</div>
	</section>

	<section>
		<h2>Inputs</h2>
		<div class="row">
			<SearchInput bind:value={query} placeholder="Search songs…" />
			<span class="muted">value: “{query}”</span>
		</div>
	</section>

	<section>
		<h2>Confidence</h2>
		<div class="col">
			<div class="row"><ConfidenceBar value={0.9} color="var(--mood-romantic)" /> high</div>
			<div class="row"><ConfidenceBar value={0.6} color="var(--mood-chill)" /> medium</div>
			<div class="row">
				<ConfidenceBar value={0.3} color="var(--ink-faint)" /> low — needs input
			</div>
		</div>
	</section>

	<section>
		<h2>Cards &amp; track rows</h2>
		<div class="grid">
			<TrackCard
				title="Slow Tide"
				artist="Neon Harbour"
				art="linear-gradient(135deg, color-mix(in srgb, var(--mood-chill) 60%, white), var(--mood-chill))"
				moodColor="var(--mood-chill)"
				why="tagged chill · 34 plays"
				confidence={0.85}
			/>
			<TrackCard
				title="Two Teacups"
				artist="Rhea Kaur"
				art="linear-gradient(135deg, color-mix(in srgb, var(--mood-romantic) 55%, white), var(--mood-romantic))"
				moodColor="var(--mood-romantic)"
				why="tagged love · slow-dance"
				confidence={0.9}
			/>
			<TrackCard
				title="Reading Room"
				artist="Anaya Frost"
				art="linear-gradient(135deg, color-mix(in srgb, var(--mood-focus) 55%, white), var(--mood-focus))"
				moodColor="var(--mood-focus)"
				why="no lyrics · instrumental"
				confidence={0.4}
			/>
		</div>
		<div style="margin-top: var(--space-4); max-width: 420px">
			<Card>
				<h3 style="margin-bottom: var(--space-2)">A plain card</h3>
				<p class="muted">
					Surfaces, borders, and shadows all come from tokens, so cards sit correctly in both
					themes.
				</p>
			</Card>
		</div>
	</section>
</div>

<style>
	.page {
		max-width: 860px;
		margin: 0 auto;
		padding: var(--space-8) var(--space-5) var(--space-10);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-family: var(--font-serif);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent-ink);
	}
	.logo {
		width: 20px;
		height: 20px;
		border-radius: 7px;
		background: var(--accent);
	}
	.lede {
		color: var(--ink-soft);
		margin: var(--space-2) 0 var(--space-6);
	}
	section {
		padding: var(--space-6) 0;
		border-top: 1px solid var(--border);
	}
	h2 {
		font-size: var(--text-lg);
		margin-bottom: var(--space-4);
	}
	h3 {
		font-size: var(--text-md);
		margin: var(--space-5) 0 var(--space-3);
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-wrap: wrap;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}
	.swatches {
		display: flex;
		gap: var(--space-4);
		flex-wrap: wrap;
	}
	.swatch {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		align-items: center;
	}
	.chipbox {
		width: 64px;
		height: 44px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border);
	}
	code {
		font-size: var(--text-xs);
		color: var(--ink-soft);
	}
	.typestack {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}
	.typerow {
		display: flex;
		align-items: baseline;
		gap: var(--space-4);
	}
	.typelabel {
		width: 120px;
		flex: none;
		font-size: var(--text-xs);
		color: var(--ink-faint);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: var(--space-3);
	}
	.muted {
		color: var(--ink-soft);
		font-size: var(--text-sm);
	}
</style>
