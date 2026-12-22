<script lang="ts">
	import type { Map as MapLibreMap } from 'maplibre-gl';
	import { CENTER, isInQuito } from '#lib/geo/quito.ts';

	let {
		lat = $bindable(),
		lng = $bindable(),
		error
	}: { lat: string; lng: string; error?: string } = $props();

	let mapStatus = $state<'cargando' | 'listo' | 'error'>('cargando');
	let message = $state('');
	let isLocating = $state(false);
	let map: MapLibreMap | undefined;

	const outside = $derived(Boolean(lat && lng) && !isInQuito(Number(lat), Number(lng)));

	function mount(container: HTMLElement) {
		let disposed = false;
		(async () => {
			const { createMap } = await import('#lib/map/map.ts');
			if (disposed) return;
			const start: [number, number] = lat && lng ? [Number(lng), Number(lat)] : CENTER;
			const current = createMap({ container, center: start, zoom: lat && lng ? 16 : 11 });
			current.scrollZoom.disable();
			map = current;
			current.on('moveend', (event) => {
				// Solo cuenta si la persona movió el mapa o usó su ubicación.
				if (!event.originalEvent && !('located' in event)) return;
				const center = current.getCenter();
				lat = center.lat.toFixed(5);
				lng = center.lng.toFixed(5);
			});
			await current.once('style.load');
			mapStatus = 'listo';
		})().catch((cause) => {
			console.error('No se pudo abrir el mapa:', cause);
			mapStatus = 'error';
		});
		return () => {
			disposed = true;
			map?.remove();
			map = undefined;
		};
	}

	function locate() {
		if (!navigator.geolocation) {
			message = 'Tu navegador no comparte la ubicación. Mueve el mapa.';
			return;
		}
		isLocating = true;
		message = 'Buscando tu ubicación…';
		navigator.geolocation.getCurrentPosition(
			({ coords }) => {
				isLocating = false;
				lat = coords.latitude.toFixed(5);
				lng = coords.longitude.toFixed(5);
				map?.jumpTo({ center: [coords.longitude, coords.latitude], zoom: 17 }, { located: true });
				message = `Ubicación encontrada, con un margen de ${Math.round(coords.accuracy)} metros. Ajusta el mapa si hace falta.`;
			},
			() => {
				isLocating = false;
				message = 'No pudimos obtener tu ubicación. Mueve el mapa hasta el daño.';
			},
			{ enableHighAccuracy: true, timeout: 12_000 }
		);
	}

	function useCenter() {
		const center = map?.getCenter();
		if (!center) return;
		lat = center.lat.toFixed(5);
		lng = center.lng.toFixed(5);
		message = 'Lugar marcado.';
	}

	// Sin atributo "open": al hidratar, cerraría el panel que la persona ya abrió.
	let manual: HTMLDetailsElement;
	$effect(() => {
		if (mapStatus === 'error') manual.open = true;
	});
</script>

<div class="picker">
	<div class={['picker-map', mapStatus === 'error' && 'is-off']}>
		<div class="map-canvas" {@attach mount}></div>
		<svg class="crosshair" viewBox="0 0 44 56" aria-hidden="true" data-set={Boolean(lat && lng)}>
			<rect x="10" y="6" width="24" height="24" rx="4" transform="rotate(45 22 18)" />
			<path d="M22 34v20" />
		</svg>
		{#if mapStatus === 'cargando'}<p class="map-note" role="status">Cargando el mapa…</p>{/if}
	</div>
	<div class="row">
		<button type="button" class="btn" onclick={locate} disabled={isLocating}>
			Usar mi ubicación
		</button>
		{#if mapStatus === 'listo'}
			<button type="button" class="btn" onclick={useCenter}>Marcar este punto</button>
		{/if}
	</div>
	<p class="help" role="status">
		{#if message}{message}{:else}Mueve el mapa hasta que la punta quede sobre el daño.{/if}
	</p>
	{#if error || outside}
		<p class="error" id="error-lugar">
			{outside ? 'Ese punto está fuera de Quito. Mueve el mapa hasta el daño.' : error}
		</p>
	{/if}
	<details bind:this={manual}>
		<summary>Escribir las coordenadas</summary>
		<div class="row">
			<label class="field">
				Latitud
				<input
					name="lat"
					bind:value={lat}
					inputmode="text"
					autocomplete="off"
					placeholder="-0.22010"
				/>
			</label>
			<label class="field">
				Longitud
				<input
					name="lng"
					bind:value={lng}
					inputmode="text"
					autocomplete="off"
					placeholder="-78.51230"
				/>
			</label>
		</div>
	</details>
</div>
