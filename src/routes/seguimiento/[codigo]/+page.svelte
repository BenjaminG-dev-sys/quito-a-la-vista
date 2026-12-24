<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import ShareLink from '#lib/components/ShareLink.svelte';
	import { formatDate, KINDS, REJECT_REASONS } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const report = $derived(data.report);
	const url = $derived(`${page.url.origin}${page.url.pathname}`);
	const titles = {
		pendiente: 'Tu reporte está en revisión',
		publicado: 'Tu reporte está publicado',
		arreglado: 'El daño que reportaste está arreglado',
		rechazado: 'No publicamos tu reporte',
		oculto: 'Retiramos tu reporte del mapa'
	};
</script>

<svelte:head>
	<title>Sigue tu reporte | Quito a la Vista</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="page">
	<div class="intro">
		<h1>{titles[report.status]}</h1>
		<p>
			{KINDS[report.kind].label}{report.place ? ` en ${report.place}` : ''}. Lo recibimos el {formatDate(
				report.createdAt
			)}.
		</p>
	</div>

	{#if report.status === 'pendiente'}
		<p>Una persona lo revisará. Si cumple las normas, aparecerá en el mapa.</p>
	{:else if report.status === 'rechazado'}
		<p>{REJECT_REASONS[report.reason ?? 'otro'].message}</p>
		<p><a href="/acerca#normas">Qué no publicamos</a></p>
	{:else if report.status === 'oculto'}
		<p>Ya no es público. Puedes volver a reportar el daño si sigue ahí.</p>
	{:else}
		<div class="row"><a class="btn btn-ink" href="/reporte/{report.id}">Ver el reporte</a></div>
	{/if}

	<section class="notice">
		<h2>Guarda este enlace</h2>
		<p>Aquí verás si se publica o se arregla. Es privado y no lo podemos recuperar.</p>
		<p class="wrap"><a href={url}>{url}</a></p>
		<ShareLink {url} text="Mi reporte en Quito a la Vista:" />
	</section>

	{#if report.status === 'pendiente'}
		<p>
			Para pedir el arreglo, avisa también a la entidad responsable. En
			<a href="/acerca#canales">Cómo funciona</a> están los canales oficiales que comprobamos.
		</p>
	{/if}
	<div class="row">
		<a class="btn" href="/">Ver el mapa</a>
		<a class="btn" href="/reportar">Reportar otro daño</a>
	</div>

	<details>
		<summary>Borrar mi reporte</summary>
		<form class="stack" method="POST" action="?/borrar" {@attach enhance()}>
			<p>
				Se borrarán el reporte, sus fotos y las respuestas de otras personas. No se puede deshacer.
			</p>
			<div class="row"><button class="btn" type="submit">Borrar definitivamente</button></div>
		</form>
	</details>
</div>
