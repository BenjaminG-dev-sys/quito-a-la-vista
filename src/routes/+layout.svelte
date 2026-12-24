<script lang="ts">
	import logo from '#lib/assets/favicon.svg';
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { measureVisit, startMeasuring } from '#lib/measure.ts';
	import type { LayoutProps } from './$types';
	import '@fontsource-variable/host-grotesk/wght.css';
	import '@fontsource-variable/geist-mono/wght.css';
	import '../styles/app.css';

	let { children }: LayoutProps = $props();
	onMount(startMeasuring);
	afterNavigate(({ from, to }) => {
		// Cambiar un filtro o enviar un formulario no es abrir otra página.
		if (from?.url.pathname !== to?.url.pathname) measureVisit(to?.route.id ?? null);
	});

	const isActive = (path: string) => (page.url.pathname === path ? 'page' : undefined);
</script>

<svelte:head>
	<link rel="icon" href={logo} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/icono.png" />
	<meta name="theme-color" content="#f8f4f1" />
	<link rel="alternate" type="application/geo+json" href="/datos/reportes.geojson" />
	<meta property="og:site_name" content="Quito a la Vista" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<a class="skip" href="#contenido">Ir al contenido</a>
{#if navigating.to}
	<div class="loading" role="status"><span class="visually-hidden">Cargando…</span></div>
{/if}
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
	<a href="/privacidad">Privacidad</a>
	<a href="/terminos">Términos</a>
	<a href="/acerca#datos">Datos abiertos</a>
	<a href="https://github.com/BenjaminG-dev-sys/quito-a-la-vista">Código fuente</a>
	<span>Creado por <a href="https://github.com/BenjaminG-dev-sys">BenjaminG-dev-sys</a></span>
</footer>
