<script lang="ts">
	import { setInputFile, shrinkPhoto } from '#lib/photo.ts';

	let {
		label = 'Foto',
		isOptional = false,
		error
	}: { label?: string; isOptional?: boolean; error?: string } = $props();

	let previewUrl = $state('');
	let readError = $state('');

	async function choose(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		previewUrl = '';
		readError = '';
		if (!file) return;
		try {
			const small = await shrinkPhoto(file);
			setInputFile(input, small);
			previewUrl = URL.createObjectURL(small);
		} catch (cause) {
			console.warn('No se pudo leer la foto:', cause);
			input.value = '';
			readError = 'No pudimos leer esa foto. Prueba con otra.';
		}
	}
</script>

<label class="field">
	{label}
	{#if isOptional}<span class="optional">(opcional)</span>{/if}
	<input type="file" name="foto" accept="image/*" onchange={choose} />
</label>
<p class="help">
	Evita caras, placas y el interior de casas. Borramos la ubicación guardada en la foto.
</p>
{#if previewUrl}<img class="preview" src={previewUrl} alt="Vista previa de tu foto" />{/if}
{#if readError || error}<p class="error">{readError || error}</p>{/if}
