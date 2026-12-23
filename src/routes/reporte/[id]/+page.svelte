<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import OnSite from '#lib/components/OnSite.svelte';
	import ReportMap from '#lib/components/ReportMap.svelte';
	import ShareLink from '#lib/components/ShareLink.svelte';
	import Sign from '#lib/components/Sign.svelte';
	import { daysOpen, formatDate, formatDays, KINDS, STATES, VERIFICATIONS } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const report = $derived(data.report);
	const kind = $derived(KINDS[report.kind].label);
	const days = $derived(formatDays(daysOpen(report)));
	const title = $derived(report.place ? `${kind}: ${report.place}` : kind);
	const url = $derived(`${page.url.origin}/reporte/${report.id}`);
	const summary = $derived(
		{
			arreglado: `Se arregló después de ${days}.`,
			abierto: `Lleva ${days} abierto.`,
			sin_confirmar: `Se informó hace ${days} y nadie lo ha confirmado hace poco.`
		}[report.state]
	);
</script>

<svelte:head>
	<title>{title} | Quito a la Vista</title>
	<meta name="description" content={summary} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={summary} />
	<meta property="og:url" content={url} />
	<meta property="og:type" content="article" />
	<meta
		property="og:image"
		content="{page.url.origin}/{report.hasPhoto ? `fotos/${report.id}` : 'compartir.png'}"
	/>
</svelte:head>

<article class="page detail">
	<div class="detail-main">
		<header class="detail-head">
			<Sign kind={report.kind} state={report.state} />
			<div>
				<h1>{kind}</h1>
				{#if report.place}<p>{report.place}</p>{/if}
			</div>
		</header>

		<p class="days">
			<strong>{days}</strong>
			{{
				arreglado: 'tardó en arreglarse',
				abierto: 'sin arreglo registrado',
				sin_confirmar: 'desde que se informó'
			}[report.state]}
		</p>

		{#if report.hasPhoto}
			<img class="photo" src="/fotos/{report.id}" alt="Foto del daño: {title}" />
		{/if}
		{#if report.description}<p class="description">{report.description}</p>{/if}

		<dl class="facts">
			<div>
				<dt>Estado</dt>
				<dd>{STATES[report.state]}</dd>
			</div>
			<div>
				<dt>{report.source ? 'Informado' : 'Reportado'}</dt>
				<dd>{formatDate(report.createdAt)}</dd>
			</div>
			<div>
				<dt>Visto por última vez</dt>
				<dd>{formatDate(report.lastSeenAt)}</dd>
			</div>
			{#if report.fixedAt}<div>
					<dt>Arreglado</dt>
					<dd>{formatDate(report.fixedAt)}</dd>
				</div>{/if}
			{#if report.source}
				<div>
					<dt>Fuente</dt>
					<dd><a href={report.source.url} rel="noopener">{report.source.name}</a></dd>
				</div>
			{/if}
			{#if report.fixSource}
				<div>
					<dt>Fuente del arreglo</dt>
					<dd><a href={report.fixSource.url} rel="noopener">{report.fixSource.name}</a></dd>
				</div>
			{/if}
			<div>
				<dt>Verificación</dt>
				<dd><a href="/acerca#verificacion">{VERIFICATIONS[report.verification]}</a></dd>
			</div>
			<div>
				<dt>Confirmaciones</dt>
				<dd>
					{report.confirmations}{#if report.onSiteConfirmations}, {report.onSiteConfirmations} desde el
						lugar{/if}
				</dd>
			</div>
		</dl>
	</div>

	<div class="detail-side">
		<ReportMap
			points={[report]}
			center={[report.lng, report.lat]}
			zoom={16}
			label="Ubicación del daño"
			isEmbedded
		/>
		<p class="help">
			{#if report.isApproximate}Ubicación aproximada, según el lugar que nombra la fuente.
			{:else}<span class="fig">{report.lat}, {report.lng}</span>{/if}
		</p>

		{#if report.state !== 'arreglado'}
			<form method="POST" {@attach enhance()} class="signals">
				<h2>¿Pasaste por ahí?</h2>
				{#if !report.isApproximate}<OnSite point={report} />{/if}
				<div class="row">
					<button
						class="btn btn-ink"
						type="submit"
						name="senal"
						value="sigue"
						aria-pressed={data.signal === 'sigue'}
					>
						Yo también lo vi
					</button>
					<button
						class="btn"
						type="submit"
						name="senal"
						value="arreglado"
						aria-pressed={data.signal === 'arreglado'}
					>
						Ya lo arreglaron
					</button>
				</div>
				<p class="help" role="status">
					{#if form?.message}{form.message}
					{:else if data.signal === 'sigue'}Dijiste que sigue ahí. Puedes cambiarlo.
					{:else if data.signal === 'arreglado'}Dijiste que ya lo arreglaron. Una persona lo
						comprobará.
					{:else}Tu respuesta ayuda a saber si el daño sigue ahí.{/if}
				</p>
			</form>
		{/if}

		<div class="share">
			<h2>Compartir</h2>
			<ShareLink {url} text="{title}. {summary}" />
		</div>
	</div>
</article>
