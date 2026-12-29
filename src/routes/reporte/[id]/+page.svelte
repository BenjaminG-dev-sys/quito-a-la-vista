<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import History from '#lib/components/History.svelte';
	import OnSite from '#lib/components/OnSite.svelte';
	import PhotoInput from '#lib/components/PhotoInput.svelte';
	import ReportMap from '#lib/components/ReportMap.svelte';
	import Seo from '#lib/components/Seo.svelte';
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
	// Una foto de antes de la última reapertura muestra un arreglo que no duró.
	const fixPhoto = $derived.by(() => {
		if (report.state !== 'arreglado') return;
		const reopened = data.history.findLastIndex(({ kind }) => kind === 'reabierto');
		const photo = data.history.slice(reopened + 1).findLast(({ kind }) => kind === 'foto');
		return photo?.kind === 'foto' ? photo : undefined;
	});
	let signalFailed = $state(false);
	let isSendingPhoto = $state(false);
	let photoFailed = $state(false);
</script>

<Seo
	{title}
	description={report.description ? `${summary} ${report.description}` : summary}
	type="article"
	image={report.hasPhoto ? `/fotos/${report.id}` : undefined}
	data={{
		'@type': 'BreadcrumbList',
		itemListElement: [
			{ '@type': 'ListItem', position: 1, name: 'Mapa', item: `${page.url.origin}/` },
			{ '@type': 'ListItem', position: 2, name: title, item: url }
		]
	}}
/>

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

		{#if fixPhoto}
			<div class={['compare', report.hasPhoto && 'has-both']}>
				{#if report.hasPhoto}
					<figure>
						<img class="photo" src="/fotos/{report.id}" alt="Foto del daño: {title}" />
						<figcaption>Antes</figcaption>
					</figure>
				{/if}
				<figure>
					<img
						class="photo"
						src="/fotos/arreglo/{fixPhoto.photoId}"
						alt="Foto del arreglo: {title}"
					/>
					<figcaption>Después</figcaption>
				</figure>
			</div>
		{:else if report.hasPhoto}
			<img class="photo" src="/fotos/{report.id}" alt="Foto del daño: {title}" />
		{/if}
		{#if report.description}<p class="description">{report.description}</p>{/if}

		<dl class="facts">
			<div>
				<dt>Estado</dt>
				<dd>{STATES[report.state]}</dd>
			</div>
			<div>
				<dt>Visto por última vez</dt>
				<dd>{formatDate(report.lastSeenAt)}</dd>
			</div>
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

		<section class="stack">
			<h2>Historial</h2>
			<History events={data.history} featuredPhoto={fixPhoto?.photoId} />
		</section>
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
			<form
				method="POST"
				action="?/senal"
				{@attach enhance(() => {
					signalFailed = false;
					return async ({ result, update }) => {
						// Sin esto, una falla de red cambia de página. Y vaciar el formulario quitaría «Estoy en el lugar».
						if (result.type === 'error') signalFailed = true;
						else await update({ reset: false });
					};
				})}
				class="signals"
			>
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
					{#if signalFailed}No pudimos enviar tu respuesta. Revisa tu conexión e intenta de nuevo.
					{:else if form?.message}{form.message}
					{:else if data.signal === 'sigue'}Dijiste que sigue ahí. Puedes cambiarlo.
					{:else if data.signal === 'arreglado'}Dijiste que ya lo arreglaron. Una persona lo
						comprobará.
					{:else}Tu respuesta ayuda a saber si el daño sigue ahí.{/if}
				</p>
			</form>
		{/if}

		{#if !fixPhoto}
			<section class="signals">
				<h2>Foto del arreglo</h2>
				{#if form?.photoSent}
					<p role="status">Recibimos tu foto. Una persona la revisará antes de publicarla.</p>
				{:else}
					<!-- Sin un "open" fijo: al hidratar, cerraría lo que la persona ya abrió. -->
					<details {...form?.photoError ? { open: true } : {}}>
						<summary>Enviar una foto</summary>
						<form
							class="signals"
							method="POST"
							action="?/foto"
							enctype="multipart/form-data"
							{@attach enhance(() => {
								isSendingPhoto = true;
								photoFailed = false;
								return async ({ result, update }) => {
									if (result.type === 'error') photoFailed = true;
									else await update({ reset: false });
									isSendingPhoto = false;
								};
							})}
						>
							<PhotoInput
								label="Muestra cómo quedó"
								error={photoFailed
									? 'No pudimos enviarla. Revisa tu conexión e intenta de nuevo.'
									: form?.photoError}
							/>
							{#if !report.isApproximate}<OnSite point={report} />{/if}
							<div class="row">
								<button class="btn" type="submit" disabled={isSendingPhoto}>
									{isSendingPhoto ? 'Enviando…' : 'Enviar foto'}
								</button>
							</div>
						</form>
					</details>
				{/if}
			</section>
		{/if}

		<div class="share">
			<h2>Compartir</h2>
			<ShareLink {url} text="{title}. {summary}" />
		</div>
	</div>
</article>
