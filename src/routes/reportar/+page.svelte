<script lang="ts">
	import { enhance } from '$app/forms';
	import OnSite from '#lib/components/OnSite.svelte';
	import PlacePicker from '#lib/components/PlacePicker.svelte';
	import Sign from '#lib/components/Sign.svelte';
	import { isInQuito } from '#lib/geo/quito.ts';
	import { setInputFile, shrinkPhoto } from '#lib/photo.ts';
	import { KINDS, type Kind } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	const initial = () => form?.values;
	let kind = $state(initial()?.kind ?? '');
	let lat = $state(initial()?.lat ?? '');
	let lng = $state(initial()?.lng ?? '');
	let description = $state(initial()?.description ?? '');
	let place = $state(initial()?.place ?? '');
	let isSending = $state(false);
	let photoUrl = $state('');
	let photoError = $state('');
	let nearby = $state<{ id: number; place: string; meters: number }[]>([]);

	const errors = $derived((form?.errors ?? {}) as Record<string, string | undefined>);

	$effect(() => {
		const query = { tipo: kind, lat, lng };
		nearby = [];
		if (!kind || !lat || !lng || !isInQuito(Number(lat), Number(lng))) return;
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const response = await fetch(`/api/cercanos?${new URLSearchParams(query)}`, {
					signal: controller.signal
				});
				if (response.ok) nearby = await response.json();
			} catch (error) {
				// El aviso es una ayuda: sin él, el reporte se puede enviar igual.
				if (!controller.signal.aborted) console.warn('No se buscaron daños cercanos:', error);
			}
		}, 400);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	async function choosePhoto(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		clearPreview();
		if (!file) return;
		try {
			const small = await shrinkPhoto(file);
			setInputFile(input, small);
			photoUrl = URL.createObjectURL(small);
		} catch (error) {
			console.warn('No se pudo leer la foto:', error);
			input.value = '';
			photoError = 'No pudimos leer esa foto. Prueba con otra.';
		}
	}

	function clearPreview() {
		if (photoUrl) URL.revokeObjectURL(photoUrl);
		photoUrl = '';
		photoError = '';
	}
</script>

<svelte:head>
	<title>Reportar un daño | Quito a la Vista</title>
	<meta
		name="description"
		content="Reporta un daño en Quito desde tu celular, sin crear una cuenta."
	/>
</svelte:head>

<form
	class="page form"
	method="POST"
	enctype="multipart/form-data"
	novalidate
	{@attach enhance(() => {
		isSending = true;
		return async ({ update }) => {
			await update({ reset: false });
			isSending = false;
			document.querySelector<HTMLElement>('.error')?.scrollIntoView({ block: 'center' });
		};
	})}
>
	<div class="intro">
		<h1>Reportar un daño</h1>
		<p>No necesitas cuenta. Una persona revisa cada reporte antes de publicarlo.</p>
	</div>

	{#if form?.message}<p class="error notice" role="alert">{form.message}</p>{/if}

	<fieldset aria-describedby={errors.kind ? 'error-tipo' : undefined}>
		<legend>¿Qué está dañado?</legend>
		<div class="choices">
			{#each Object.entries(KINDS) as [value, { label }] (value)}
				<label class="choice">
					<input type="radio" name="tipo" {value} bind:group={kind} />
					<Sign kind={value as Kind} />
					<span>{label}</span>
				</label>
			{/each}
		</div>
		{#if errors.kind}<p class="error" id="error-tipo">{errors.kind}</p>{/if}
	</fieldset>

	<fieldset aria-describedby={errors.lat ? 'error-lugar' : undefined}>
		<legend>¿Dónde está?</legend>
		<PlacePicker bind:lat bind:lng error={errors.lat} />
		{#if nearby.length}
			<div class="notice" role="status">
				<p>Ya hay un reporte parecido muy cerca. Si es el mismo daño, confírmalo:</p>
				<ul>
					{#each nearby as item (item.id)}
						<li>
							<a href="/reporte/{item.id}">{item.place || `Reporte ${item.id}`}</a>, a {item.meters} metros
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		<OnSite point={lat && lng ? { lat: Number(lat), lng: Number(lng) } : null} />
		<label class="field">
			Calle o referencia <span class="optional">(opcional)</span>
			<input name="lugar" maxlength="120" bind:value={place} autocomplete="off" />
		</label>
		{#if errors.place}<p class="error">{errors.place}</p>{/if}
	</fieldset>

	<fieldset>
		<legend>¿Cómo se ve?</legend>
		<label class="field">
			Foto <span class="optional">(opcional)</span>
			<input type="file" name="foto" accept="image/*" onchange={choosePhoto} />
		</label>
		<p class="help">
			Evita caras, placas y el interior de casas. Borramos la ubicación guardada en la foto.
		</p>
		{#if photoUrl}<img class="preview" src={photoUrl} alt="Vista previa de tu foto" />{/if}
		{#if photoError || errors.photo}<p class="error">{photoError || errors.photo}</p>{/if}

		<label class="field">
			Descripción <span class="optional">(opcional)</span>
			<textarea name="descripcion" rows="4" maxlength="500" bind:value={description}></textarea>
		</label>
		<p class="help">
			No escribas nombres, teléfonos ni datos personales. <span class="fig">
				{description.length}/500
			</span>
		</p>
		{#if errors.description}<p class="error">{errors.description}</p>{/if}
	</fieldset>

	<label class="trap" aria-hidden="true">
		Sitio web <input name="sitio_web" tabindex="-1" autocomplete="off" />
	</label>

	<div class="submit">
		<button type="submit" class="btn btn-ink" disabled={isSending}>
			{isSending ? 'Enviando…' : 'Enviar reporte'}
		</button>
		<p class="help">Este sitio no es del Municipio y no le envía tu reporte.</p>
	</div>
</form>
