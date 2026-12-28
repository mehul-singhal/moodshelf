<script lang="ts">
	import { theme, setTheme, type ThemePref } from '../theme.svelte';

	const options: { value: ThemePref; label: string }[] = [
		{ value: 'auto', label: 'Auto' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];
</script>

<div class="seg" role="group" aria-label="Theme">
	{#each options as option (option.value)}
		<button
			class={['opt', theme.pref === option.value && 'active']}
			aria-pressed={theme.pref === option.value}
			onclick={() => setTheme(option.value)}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	.seg {
		display: inline-flex;
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		padding: 2px;
	}
	.opt {
		border: none;
		background: transparent;
		color: var(--ink-soft);
		font-size: var(--text-xs);
		font-weight: 600;
		padding: 5px 12px;
		border-radius: var(--radius-pill);
		cursor: pointer;
		transition:
			background var(--transition-fast),
			color var(--transition-fast);
	}
	.opt:hover {
		color: var(--ink);
	}
	.opt.active {
		background: var(--bg-raised);
		color: var(--accent-ink);
		box-shadow: var(--shadow-sm);
	}
</style>
