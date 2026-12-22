import * as maplibre from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { quito } from '#lib/geo/quito.ts';
import { KIND_PATHS } from '#lib/icons.ts';
import { KINDS, STATES, type Kind, type State } from '#lib/reports.ts';

maplibre.setWorkerUrl(workerUrl);

// Para usar un servidor de mapas propio, cambia esta dirección y la política CSP en vite.config.ts.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const LOCALE = {
	'NavigationControl.ZoomIn': 'Acercar',
	'NavigationControl.ZoomOut': 'Alejar',
	'AttributionControl.ToggleAttribution': 'Mostrar créditos del mapa',
	'Map.Title': 'Mapa',
	'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl y la rueda para acercar el mapa',
	'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ y la rueda para acercar el mapa',
	'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa'
};

export const token = (name: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();

interface MapOptions {
	container: HTMLElement;
	center: [number, number];
	zoom: number;
	/** Dentro de una página larga, el mapa no debe atrapar el desplazamiento. */
	isEmbedded?: boolean;
}

export function createMap({ container, center, zoom, isEmbedded = false }: MapOptions) {
	const map = new maplibre.Map({
		container,
		style: STYLE_URL,
		center,
		zoom,
		minZoom: 8,
		maxBounds: [
			[-79.6, -1.1],
			[-77.5, 0.8]
		],
		dragRotate: false,
		pitchWithRotate: false,
		touchPitch: false,
		cooperativeGestures: isEmbedded,
		attributionControl: { compact: true },
		locale: LOCALE
	});
	map.touchZoomRotate.disableRotation();
	map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
	map.on('style.load', () => {
		map.addSource('quito', { type: 'geojson', data: quito });
		map.addLayer({
			id: 'quito',
			type: 'line',
			source: 'quito',
			paint: { 'line-color': token('--map-line'), 'line-width': 1.5, 'line-dasharray': [3, 2] }
		});
	});
	return map;
}

async function drawSign(kind: Kind, state: State) {
	const fill = token(`--sign-${state}`);
	const ink = token(`--sign-${state}-ink`);
	const edge = token(`--sign-${state}-edge`);
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="88" height="88" viewBox="0 0 44 44">
		<rect x="8" y="8" width="28" height="28" rx="4" transform="rotate(45 22 22)" fill="${fill}" stroke="${edge}" stroke-width="2"/>
		<g transform="translate(13 13) scale(.75)" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${KIND_PATHS[kind]}</g>
	</svg>`;
	const image = new Image(88, 88);
	image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
	await image.decode();
	return image;
}

export async function addSignImages(map: maplibre.Map) {
	const pairs = (Object.keys(KINDS) as Kind[]).flatMap((kind) =>
		(Object.keys(STATES) as State[]).map((state) => [kind, state] as const)
	);
	await Promise.all(
		pairs.map(async ([kind, state]) => {
			const image = await drawSign(kind, state);
			map.addImage(`${kind}-${state}`, image, { pixelRatio: 2 });
		})
	);
}

export { maplibre };
