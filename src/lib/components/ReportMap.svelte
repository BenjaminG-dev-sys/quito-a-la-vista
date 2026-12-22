<script lang="ts">
	import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
	import { goto } from '$app/navigation';
	import { CENTER } from '#lib/geo/quito.ts';
	import type { PublicReport } from '#lib/reports.ts';

	type Point = Pick<PublicReport, 'id' | 'kind' | 'state' | 'lat' | 'lng'>;
	let {
		points,
		center = CENTER,
		zoom = 11,
		label,
		isEmbedded = false
	}: {
		points: Point[];
		center?: [number, number];
		zoom?: number;
		label: string;
		isEmbedded?: boolean;
	} = $props();

	let status = $state<'cargando' | 'listo' | 'error'>('cargando');
	let map: MapLibreMap | undefined;

	const toGeoJson = (items: Point[]) => ({
		type: 'FeatureCollection' as const,
		features: items.map(({ id, kind, state, lat, lng }) => ({
			type: 'Feature' as const,
			geometry: { type: 'Point' as const, coordinates: [lng, lat] },
			properties: { id, icon: `${kind}-${state}` }
		}))
	});

	function mount(container: HTMLElement) {
		let disposed = false;
		start(container, () => disposed).catch((error) => {
			console.error('No se pudo abrir el mapa:', error);
			status = 'error';
		});
		return () => {
			disposed = true;
			map?.remove();
			map = undefined;
		};
	}

	async function start(container: HTMLElement, isDisposed: () => boolean) {
		const { createMap, addSignImages, token } = await import('#lib/map/map.ts');
		if (isDisposed()) return;
		const current = createMap({ container, center, zoom, isEmbedded });
		map = current;
		current.on('error', ({ error }) => {
			console.error('Error del mapa:', error);
			if (!current.isStyleLoaded() && status === 'cargando') status = 'error';
		});
		await current.once('style.load');
		await addSignImages(current);
		if (isDisposed()) return;

		current.addSource('reports', {
			type: 'geojson',
			data: toGeoJson(points),
			cluster: true,
			clusterRadius: 44,
			clusterMaxZoom: 15
		});
		current.addLayer({
			id: 'groups',
			type: 'circle',
			source: 'reports',
			filter: ['has', 'point_count'],
			paint: {
				'circle-color': token('--map-ink'),
				'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 100, 28],
				'circle-stroke-width': 2,
				'circle-stroke-color': token('--map-paper')
			}
		});
		current.addLayer({
			id: 'group-count',
			type: 'symbol',
			source: 'reports',
			filter: ['has', 'point_count'],
			layout: {
				'text-field': ['get', 'point_count_abbreviated'],
				'text-font': ['Noto Sans Bold'],
				'text-size': 14
			},
			paint: { 'text-color': token('--map-paper') }
		});
		current.addLayer({
			id: 'signs',
			type: 'symbol',
			source: 'reports',
			filter: ['!', ['has', 'point_count']],
			layout: { 'icon-image': ['get', 'icon'], 'icon-allow-overlap': true }
		});

		current.on('click', 'signs', ({ features }) => {
			const id = features?.[0]?.properties.id;
			if (id) goto(`/reporte/${id}`);
		});
		current.on('click', 'groups', async ({ features }) => {
			const group = features?.[0];
			if (group?.geometry.type !== 'Point') return;
			const source = current.getSource<GeoJSONSource>('reports')!;
			const target = await source.getClusterExpansionZoom(group.properties.cluster_id);
			current.easeTo({ center: group.geometry.coordinates as [number, number], zoom: target });
		});
		for (const layer of ['signs', 'groups']) {
			current.on('mouseenter', layer, () => (current.getCanvas().style.cursor = 'pointer'));
			current.on('mouseleave', layer, () => (current.getCanvas().style.cursor = ''));
		}
		status = 'listo';
	}

	$effect(() => {
		const data = toGeoJson(points);
		if (status === 'listo') map?.getSource<GeoJSONSource>('reports')?.setData(data);
	});
</script>

<section class="map" aria-label={label} data-status={status}>
	<div class="map-canvas" {@attach mount}></div>
	{#if status === 'cargando'}
		<p class="map-note" role="status">Cargando el mapa…</p>
	{:else if status === 'error'}
		<p class="map-note" role="status">El mapa no cargó. Puedes seguir usando la lista.</p>
	{/if}
</section>
