<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';

	const status = $derived(page.status);
	const title = $derived(status === 404 ? 'Page not found' : 'Something went wrong');
	const message = $derived(
		page.error?.message && status !== 404
			? page.error.message
			: status === 404
				? "That page doesn't exist — it may have moved."
				: 'An unexpected error occurred. Your library and settings are safe.'
	);
</script>

<svelte:head><title>{title} · Moodshelf</title></svelte:head>

<div class="wrap">
	<div class="card">
		<span class="logo" aria-hidden="true"></span>
		<p class="status">{status}</p>
		<h1>{title}</h1>
		<p class="msg">{message}</p>
		<a class="home" href={resolve('/(app)')}>← Back to your library</a>
	</div>
</div>

<style>
	.wrap {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-6);
		background: var(--bg);
	}
	.card {
		max-width: 420px;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
	}
	.logo {
		width: 40px;
		height: 40px;
		border-radius: 12px;
		background: var(--accent);
		margin-bottom: var(--space-2);
	}
	.status {
		font-size: var(--text-xs);
		font-weight: 700;
		letter-spacing: 0.1em;
		color: var(--ink-faint);
		margin: 0;
	}
	h1 {
		font-size: var(--text-2xl);
		margin: 0;
	}
	.msg {
		color: var(--ink-soft);
		margin: 0;
		line-height: 1.5;
	}
	.home {
		margin-top: var(--space-3);
		font-weight: 600;
		color: var(--accent-ink);
		text-decoration: none;
	}
	.home:hover {
		text-decoration: underline;
	}
</style>
