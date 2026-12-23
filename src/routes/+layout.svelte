<script lang="ts">
	import logo from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';
	import '@fontsource-variable/host-grotesk/wght.css';
	import '@fontsource-variable/geist-mono/wght.css';
	import '../styles/app.css';

	let { children }: LayoutProps = $props();
	const isActive = (path: string) => (page.url.pathname === path ? 'page' : undefined);
</script>

<svelte:head>
	<link rel="icon" href={logo} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/icono.png" />
	<meta name="theme-color" content="#f8f4f1" />
	<meta property="og:site_name" content="Quito a la Vista" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<a class="skip" href="#contenido">Ir al contenido</a>
<header class="top">
	<a class="brand" href="/" aria-label="Quito a la Vista, ir al mapa">
		<img src={logo} alt="" width="32" height="32" />
		Quito a la Vista
	</a>
	<nav aria-label="Principal">
		<a href="/panorama" aria-current={isActive('/panorama')}>Panorama</a>
		<a class="top-extra" href="/acerca" aria-current={isActive('/acerca')}>Cómo funciona</a>
		{#if page.url.pathname !== '/reportar'}
			<a class="btn btn-ink" href="/reportar">Reportar</a>
		{/if}
	</nav>
</header>

<main id="contenido">{@render children()}</main>

<footer class="foot">
	<a href="/panorama">Panorama</a>
	<a href="/acerca">Cómo funciona</a>
	<a href="/acerca#privacidad">Privacidad</a>
	<a href="/acerca#datos">Datos abiertos</a>
	<a href="https://github.com/BenjaminG-dev-sys/quito-a-la-vista">Código fuente</a>
	<span>Creado por <a href="https://github.com/BenjaminG-dev-sys">BenjaminG-dev-sys</a></span>
</footer>
