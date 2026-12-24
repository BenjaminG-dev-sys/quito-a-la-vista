import { onCLS, onINP, onLCP } from 'web-vitals';
import { page } from '$app/state';

/** Respeta a quien pidió en su navegador que no lo midan. */
const isOptedOut = () =>
	navigator.doNotTrack === '1' ||
	(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

function send(ruta: string | null, medida: string, valor?: number | string) {
	if (!ruta || ruta.startsWith('/revisar') || isOptedOut()) return;
	const body = new Blob([JSON.stringify({ ruta, medida, valor })], { type: 'application/json' });
	navigator.sendBeacon('/api/medir', body);
}

export const measureVisit = (route: string | null) => send(route, 'visita');

export function reportError(error: unknown) {
	const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
	send(page.route.id, 'error', message.slice(0, 500));
}

export function startMeasuring() {
	// La página de entrada: LCP y CLS corresponden a la carga, no a donde se navegó después.
	const route = page.route.id;
	onLCP(({ value }) => send(route, 'lcp', value));
	onINP(({ value }) => send(route, 'inp', value));
	onCLS(({ value }) => send(route, 'cls', value));
}
