<script lang="ts">
	import { page } from '$app/state';

	let {
		title,
		description,
		image = '/compartir.png',
		type = 'website',
		data
	}: {
		title: string;
		description: string;
		image?: string;
		type?: 'website' | 'article';
		/** Datos estructurados de schema.org. */
		data?: Record<string, unknown>;
	} = $props();

	// Sin filtros ni páginas: todas las variantes son la misma página para un buscador.
	const url = $derived(`${page.url.origin}${page.url.pathname}`);
	// Un reporte trae texto de personas: sin escapar "<", podría cerrar la etiqueta.
	const json = $derived(
		data && JSON.stringify({ '@context': 'https://schema.org', ...data }).replaceAll('<', '\\u003c')
	);
</script>

<svelte:head>
	<title>{title} | Quito a la Vista</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:type" content={type} />
	<meta property="og:locale" content="es_EC" />
	<meta property="og:image" content="{page.url.origin}{image}" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{#if json}{@html `<script type="application/ld+json">${json}</` + 'script>'}{/if}
</svelte:head>
