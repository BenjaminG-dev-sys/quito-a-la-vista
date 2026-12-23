<script lang="ts">
	import { onMount } from 'svelte';
	import { getFix, isOnSite, isPrecise, type Fix, type Point } from '#lib/geo/distance.ts';

	let { point }: { point: Point | null } = $props();

	let isChecked = $state(false);
	let isLocating = $state(false);
	let hasFailed = $state(false);
	let fix = $state<Fix | null>(null);
	let isMounted = $state(false);
	onMount(() => {
		isMounted = true;
	});

	// Si la persona mueve el punto después, el resultado se vuelve a calcular.
	const isConfirmed = $derived(Boolean(isChecked && fix && point && isOnSite(fix, point)));

	async function change() {
		fix = null;
		hasFailed = false;
		if (!isChecked) return;
		isLocating = true;
		try {
			fix = await getFix();
		} catch {
			hasFailed = true;
		}
		isLocating = false;
	}
</script>

<!-- Sin JavaScript no se puede comprobar, así que no se ofrece. -->
{#if isMounted}
	<div>
		<label class="check">
			<input type="checkbox" bind:checked={isChecked} onchange={change} disabled={isLocating} />
			Estoy en el lugar ahora
		</label>
		<p class="help" role="status">
			{#if isLocating}Comprobando tu ubicación…
			{:else if hasFailed}No pudimos obtener tu ubicación. Puedes continuar sin ella.
			{:else if isConfirmed}Comprobado. Solo guardaremos que estabas ahí.
			{:else if fix && !isPrecise(fix)}Tu ubicación no es precisa. Puedes continuar sin ella.
			{:else if fix && point}Tu ubicación no coincide con el punto. Puedes continuar sin ella.
			{:else if fix}Falta marcar el lugar en el mapa.
			{:else}Opcional. Tu ubicación se compara en este dispositivo y no se envía.{/if}
		</p>
		{#if isConfirmed}<input type="hidden" name="en_lugar" value="si" />{/if}
	</div>
{/if}
