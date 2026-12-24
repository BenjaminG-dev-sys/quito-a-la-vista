<script lang="ts">
	import { enhance } from '$app/forms';
	import Sign from '#lib/components/Sign.svelte';
	import { formatDate, KINDS } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const tabs = [
		['pendientes', 'Pendientes'],
		['publicados', 'Publicados'],
		['cerrados', 'Cerrados'],
		['fotos', 'Fotos']
	] as const;
	const statusLabel = {
		pendiente: 'Pendiente',
		publicado: 'Publicado',
		arreglado: 'Arreglado',
		rechazado: 'Rechazado',
		oculto: 'Oculto'
	};
	const actions = {
		pendiente: [],
		publicado: [
			['arreglar', 'Marcar arreglado'],
			['ocultar', 'Ocultar']
		],
		arreglado: [['reabrir', 'Reabrir']],
		oculto: [['mostrar', 'Volver a mostrar']],
		rechazado: []
	} as const;
	const clues = (report: (typeof data.reports)[number]) =>
		[
			report.photo_key && 'tiene foto',
			report.on_site && 'enviado desde el lugar',
			report.nearby && 'hay otro parecido cerca'
		].filter(Boolean);
	const empty = {
		pendientes: 'No hay reportes por revisar.',
		publicados: 'No hay reportes publicados.',
		cerrados: 'No hay reportes cerrados.',
		fotos: 'No hay fotos de arreglos.'
	};
</script>

<svelte:head><title>Panel de revisión | Quito a la Vista</title></svelte:head>

<div class="page wide">
	<div class="bar">
		<h1>Panel de revisión</h1>
		<div class="row">
			<a class="btn" href="/revisar/estado">Estado del sitio</a>
			<form method="POST" action="?/salir" {@attach enhance()}>
				<button class="btn" type="submit">Salir</button>
			</form>
		</div>
	</div>
	<nav class="groove groove-fit" aria-label="Reportes">
		{#each tabs as [value, label] (value)}
			<a href="/revisar?ver={value}" aria-current={data.tab === value ? 'page' : undefined}>
				{label}{value === 'fotos' && data.pendingPhotos ? ` (${data.pendingPhotos})` : ''}
			</a>
		{/each}
	</nav>
	{#if form && 'message' in form}<p class="error" role="alert">{form.message}</p>{/if}

	{#if data.photos.length}
		<table>
			<thead>
				<tr>
					<th>Daño</th><th>Llegó</th><th>Foto</th><th>
						<span class="visually-hidden">Acciones</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{#each data.photos as photo (photo.id)}
					<tr>
						<td>
							<a href="/reporte/{photo.reportId}">{KINDS[photo.kind].label}</a><br />
							{photo.place || 'Sin referencia'}
						</td>
						<td>{formatDate(photo.createdAt)}</td>
						<td>
							{photo.publishedAt ? 'Publicada' : 'Pendiente'}
							{#if photo.isOnSite}<br /><span class="help">enviada desde el lugar</span>{/if}
						</td>
						<td>
							{#if photo.publishedAt}
								<form method="POST" action="/revisar?ver=fotos&/quitar" {@attach enhance()}>
									<input type="hidden" name="id" value={photo.id} />
									<button
										class="btn"
										type="submit"
										onclick={(event) => {
											if (!confirm('¿Borrar esta foto? No se puede deshacer.'))
												event.preventDefault();
										}}
									>
										Borrar
									</button>
								</form>
							{:else}
								<a class="btn" href="/revisar/fotos/{photo.id}">Revisar</a>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else if data.reports.length}
		<table>
			<thead>
				<tr>
					<th>Daño</th><th>Reportado</th><th>Estado</th><th>
						<span class="visually-hidden">Acciones</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{#each data.reports as report (report.id)}
					<tr>
						<td>
							<div class="cell">
								<Sign
									kind={report.kind}
									state={report.status === 'arreglado' ? 'arreglado' : 'abierto'}
								/>
								<span>
									<strong>{KINDS[report.kind].label}</strong><br />
									{report.place || 'Sin referencia'}
								</span>
							</div>
						</td>
						<td>{formatDate(report.created_at)}</td>
						<td>
							{statusLabel[report.status]}
							{#if report.status === 'pendiente'}
								<br /><span class="help">
									{clues(report).join(', ') || 'Sin señales adicionales'}
								</span>
							{/if}
							{#if report.fixed_signals && report.status === 'publicado'}
								<br /><span class="help">
									{report.fixed_signals === 1
										? '1 persona dice'
										: `${report.fixed_signals} personas dicen`} que ya se arregló
								</span>
							{/if}
						</td>
						<td>
							{#if report.status === 'pendiente'}
								<a class="btn" href="/revisar/{report.id}">Revisar</a>
							{:else if actions[report.status].length}
								<form
									method="POST"
									action="/revisar?ver={data.tab}&/cambiar"
									{@attach enhance()}
									class="row"
								>
									<input type="hidden" name="id" value={report.id} />
									{#each actions[report.status] as [value, label] (value)}
										<button class="btn" type="submit" name="accion" {value}>{label}</button>
									{/each}
								</form>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<p class="empty">{empty[data.tab]}</p>
	{/if}
</div>
