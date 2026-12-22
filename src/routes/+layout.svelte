<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import '../app.css';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<main>{@render children()}</main>

<footer>
	<a href="https://github.com/BenjaminG-dev-sys/quito-a-la-vista">Código abierto (AGPL-3.0)</a>
	<span>Por <a href="https://github.com/BenjaminG-dev-sys">BenjaminG-dev-sys</a></span>
</footer>
