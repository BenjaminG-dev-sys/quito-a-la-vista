<script lang="ts">
	import { enhance } from '$app/forms';
	import PhotoCover from '#lib/components/PhotoCover.svelte';
	import { setInputFile } from '#lib/photo.ts';
	import { formatDate, KINDS } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const photo = $derived(data.photo);
	let photoInput: HTMLInputElement;
	let isPhotoReady = $state(false);
	let sendFailed = $state(false);

	function keepPhoto(file: File | null) {
		if (file) setInputFile(photoInput, file);
		else photoInput.value = '';
		isPhotoReady = file !== null;
	}
</script>

<svelte:head><title>Revisar foto del arreglo | Quito a la Vista</title></svelte:head>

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
			<a href="/revisar?ver=fotos">Volver a fotos</a>
			<h1>Revisar foto del arreglo</h1>
			<p>{KINDS[photo.kind].label}{photo.place ? `: ${photo.place}` : ''}</p>
			<p class="help">
				Llegó el {formatDate(photo.createdAt)}{photo.isOnSite ? ', enviada desde el lugar' : ''}.
			</p>
		</div>
		{#if sendFailed}
			<p class="error" role="alert">
				No se guardó. Revisa tu conexión. Si tu sesión venció, entra en otra pestaña y vuelve a
				intentar.
			</p>
		{:else if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
		{#if photo.seenLater}
			<p class="notice">Después de esta foto, el daño se volvió a ver. Compruébalo antes.</p>
		{/if}

		<PhotoCover src="/revisar/fotos/{photo.id}/imagen" onready={keepPhoto} />
		<input bind:this={photoInput} type="file" name="foto" hidden tabindex="-1" aria-hidden="true" />
		<label class="check">
			<input type="checkbox" name="foto_revisada" value="si" /> No se ven caras ni placas
		</label>

		<div class="row">
			<button class="btn btn-ink" type="submit" disabled={!isPhotoReady}>
				{photo.marksFixed ? 'Publicar y marcar arreglado' : 'Publicar foto'}
			</button>
			<button
				class="btn"
				type="submit"
				formaction="?/borrar"
				formnovalidate
				onclick={(event) => {
					if (!confirm('¿Borrar esta foto? No se puede deshacer.')) event.preventDefault();
				}}
			>
				Borrar foto
			</button>
		</div>
	</form>

	<div class="detail-side">
		<h2>Antes</h2>
		{#if photo.hasBefore}
			<img class="photo" src="/fotos/{photo.reportId}" alt="El daño antes del arreglo" />
		{:else}
			<p>El reporte no tiene una foto del daño.</p>
		{/if}
		<p><a href="/reporte/{photo.reportId}">Ver el reporte</a></p>
	</div>
</div>
