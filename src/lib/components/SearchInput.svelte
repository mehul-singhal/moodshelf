<script lang="ts">
	interface Props {
		value?: string;
		placeholder?: string;
		label?: string;
	}

	let { value = $bindable(''), placeholder = 'Search…', label = 'Search' }: Props = $props();
</script>

<div class="search">
	<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" fill="none">
		<circle cx="7" cy="7" r="5" stroke="currentColor" stroke-width="1.6" />
		<path d="M11 11l3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
	</svg>
	<input type="search" bind:value {placeholder} aria-label={label} />
</div>

<style>
	.search {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		background: var(--bg-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-pill);
		padding: 8px 14px;
		min-width: 200px;
		transition: border-color var(--transition-fast);
	}
	.search:focus-within {
		border-color: var(--accent);
	}
	.icon {
		width: 15px;
		height: 15px;
		color: var(--ink-faint);
		flex: none;
	}
	input {
		border: none;
		background: transparent;
		outline: none;
		font-size: var(--text-base);
		color: var(--ink);
		width: 100%;
	}
	input::placeholder {
		color: var(--ink-faint);
	}
</style>
