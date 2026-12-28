<script lang="ts">
	interface Props {
		/** 0..1 */
		value: number;
		color?: string;
		label?: string;
	}

	let { value, color = 'var(--accent)', label = 'Confidence' }: Props = $props();

	const pct = $derived(Math.round(Math.max(0, Math.min(1, value)) * 100));
</script>

<span
	class="bar"
	role="meter"
	aria-label={label}
	aria-valuenow={pct}
	aria-valuemin="0"
	aria-valuemax="100"
	title="{label}: {pct}%"
>
	<span class="fill" style="width: {pct}%; background: {color}"></span>
</span>

<style>
	.bar {
		display: inline-block;
		width: 48px;
		height: 4px;
		border-radius: var(--radius-pill);
		background: var(--border);
		overflow: hidden;
		vertical-align: middle;
	}
	.fill {
		display: block;
		height: 100%;
		border-radius: var(--radius-pill);
	}
</style>
