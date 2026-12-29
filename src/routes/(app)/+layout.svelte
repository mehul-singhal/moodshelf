<script lang="ts">
	import { page, navigating } from '$app/state';
	import { resolve } from '$app/paths';
	import Nav from '#lib/components/Nav.svelte';
	import AiStatusIndicator from '#lib/components/AiStatusIndicator.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { children, data }: { children: Snippet; data: LayoutData } = $props();
</script>

<div class="shell">
	<a class="skip-link" href="#main-content">Skip to content</a>
	<aside class="sidebar">
		<a class="brand" href={resolve('/(app)')}>
			<span class="logo" aria-hidden="true"></span>
			<span class="word">Moodshelf</span>
		</a>
		<Nav variant="rail" />
		<div class="side-foot">
			<AiStatusIndicator status={data.ai.active ? 'ready' : 'off'} model={data.ai.label} />
			<ThemeToggle />
		</div>
	</aside>

	<div class="main-wrap">
		<header class="topbar">
			<a class="brand" href={resolve('/(app)')}>
				<span class="logo" aria-hidden="true"></span>
				<span class="word">Moodshelf</span>
			</a>
			<AiStatusIndicator status={data.ai.active ? 'ready' : 'off'} model={data.ai.label} compact />
		</header>

		<div class={['loadbar', !!navigating.to && 'on']} aria-hidden="true"></div>

		<main class="content" id="main-content" tabindex="-1">
			{#key page.url.pathname}
				{@render children()}
			{/key}
		</main>

		<nav class="tabbar" aria-label="Primary">
			<Nav variant="tab" />
		</nav>
	</div>
</div>

<style>
	.shell {
		display: flex;
		min-height: 100vh;
	}
	.sidebar {
		width: 240px;
		flex: none;
		border-right: 1px solid var(--border);
		padding: var(--space-5);
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
		position: sticky;
		top: 0;
		height: 100vh;
		background: var(--bg);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		text-decoration: none;
		font-family: var(--font-serif);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--accent-ink);
	}
	.logo {
		width: 22px;
		height: 22px;
		border-radius: 7px;
		background: var(--accent);
		flex: none;
	}
	.side-foot {
		margin-top: auto;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		align-items: flex-start;
	}
	.main-wrap {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.topbar {
		display: none;
	}
	.loadbar {
		height: 2px;
		background: var(--accent);
		transform: scaleX(0);
		transform-origin: left;
		opacity: 0;
		transition:
			transform 600ms ease,
			opacity 200ms ease;
	}
	.loadbar.on {
		transform: scaleX(0.8);
		opacity: 1;
	}
	.content {
		flex: 1;
		width: 100%;
		max-width: 1100px;
		margin: 0 auto;
		padding: var(--space-8);
	}
	.tabbar {
		display: none;
	}

	@media (max-width: 860px) {
		.sidebar {
			display: none;
		}
		.topbar {
			display: flex;
			align-items: center;
			justify-content: space-between;
			padding: var(--space-3) var(--space-5);
			border-bottom: 1px solid var(--border);
			position: sticky;
			top: 0;
			background: color-mix(in srgb, var(--bg) 92%, transparent);
			backdrop-filter: blur(8px);
			z-index: 10;
		}
		.content {
			padding: var(--space-5);
			padding-bottom: calc(68px + var(--space-5));
		}
		.tabbar {
			display: flex;
			position: fixed;
			bottom: 0;
			left: 0;
			right: 0;
			border-top: 1px solid var(--border);
			background: color-mix(in srgb, var(--bg) 92%, transparent);
			backdrop-filter: blur(8px);
			padding: var(--space-1) var(--space-2);
			z-index: 10;
		}
	}
</style>
