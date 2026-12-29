<script lang="ts">
	import { enhance } from '$app/forms';
	import PhotoCover from '#lib/components/PhotoCover.svelte';
	import ReportMap from '#lib/components/ReportMap.svelte';
	import { setInputFile } from '#lib/photo.ts';
	import { formatDate, KINDS, REJECT_REASONS } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const report = $derived(data.report);
	let photoAction = $state('publicar');
	let photoInput = $state<HTMLInputElement>();
	let isPhotoReady = $state(false);
	let sendFailed = $state(false);

	function keepPhoto(file: File | null) {
		if (!photoInput) return;
		if (file) setInputFile(photoInput, file);
		else photoInput.value = '';
		isPhotoReady = file !== null;
	}
</script>

<svelte:head><title>Revisar reporte {data.report.id} | Quito a la Vista</title></svelte:head>

<div class="page detail">
	<form
		class="detail-main form"
		method="POST"
		action="?/publicar"
		enctype="multipart/form-data"
		{@attach enhance(() => {
			sendFailed = false;
			return async ({ result, update }) => {
				// Un error o una sesión vencida cambiarían de página y borrarían lo editado y lo cubierto.
				const isLoggedOut =
					result.type === 'redirect' && result.location.endsWith('/revisar/entrar');
				if (result.type === 'error' || isLoggedOut) sendFailed = true;
				else await update();
			};
		})}
	>
		<div>
			<a href="/revisar">Volver a pendientes</a>
			<h1>Revisar reporte</h1>
			<p class="help">
				Llegó el {formatDate(report.created_at)}{report.on_site ? ', enviado desde el lugar' : ''}.
			</p>
		</div>
		{#if sendFailed}
			<p class="error" role="alert">
				No se guardó. Revisa tu conexión. Si tu sesión venció, entra en otra pestaña y vuelve a
				intentar.
			</p>
		{:else if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

		{#if report.hasPhoto}
			<fieldset>
				<legend>Foto</legend>
				<label class="check">
					<input type="radio" name="foto_accion" value="publicar" bind:group={photoAction} /> Publicar
					la foto
				</label>
				<label class="check">
					<input type="radio" name="foto_accion" value="quitar" bind:group={photoAction} /> Publicar sin
					foto
				</label>
				<div hidden={photoAction !== 'publicar'}>
					<PhotoCover src="/revisar/{report.id}/foto" onready={keepPhoto} />
					<label class="check">
						<input type="checkbox" name="foto_revisada" value="si" /> No se ven caras ni placas
					</label>
				</div>
				<input
					bind:this={photoInput}
					type="file"
					name="foto"
					hidden
					tabindex="-1"
					aria-hidden="true"
				/>
			</fieldset>
		{/if}

		<label class="field">
			Tipo
			<select name="tipo" value={report.kind}>
				{#each Object.entries(KINDS) as [value, { label }] (value)}<option {value}>
						{label}
					</option>{/each}
			</select>
		</label>
		<label class="field">
			Calle o referencia
			<input name="lugar" maxlength="120" value={report.place} autocomplete="off" />
		</label>
		<label class="field">
			Descripción
			<textarea name="descripcion" rows="4" maxlength="500" value={report.description}></textarea>
		</label>
		<p class="help">Quita nombres, teléfonos y acusaciones antes de publicar.</p>

		<div class="row">
			<button
				class="btn btn-ink"
				type="submit"
				disabled={report.hasPhoto && photoAction === 'publicar' && !isPhotoReady}
			>
				Publicar
			</button>
		</div>

		<fieldset>
			<legend>¿No se puede publicar?</legend>
			<label class="field">
				Motivo, lo verá quien reportó
				<select name="motivo">
					<option value="">Elige uno</option>
					{#each Object.entries(REJECT_REASONS) as [value, { label }] (value)}
						<option {value}>{label}</option>
					{/each}
				</select>
			</label>
			<div class="row">
				<button
					class="btn"
					type="submit"
					formaction="?/rechazar"
					formnovalidate
					onclick={(event) => {
						if (!confirm('¿Rechazar este reporte? Se borrarán su texto y su foto.'))
							event.preventDefault();
					}}
				>
					Rechazar
				</button>
			</div>
		</fieldset>
	</form>

	<div class="detail-side">
		<ReportMap
			points={[{ ...report, state: 'abierto' }]}
			center={[report.lng, report.lat]}
			zoom={16}
			label="Ubicación del reporte"
			isEmbedded
		/>
		{#if data.nearby.length}
			<div class="notice">
				<h2>Posibles duplicados</h2>
				<ul>
					{#each data.nearby as item (item.id)}
						<li>
							<a href="/reporte/{item.id}">{item.place || `Reporte ${item.id}`}</a>, a {item.meters} metros
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
</div>
