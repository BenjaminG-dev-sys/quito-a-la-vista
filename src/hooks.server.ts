import { env } from 'cloudflare:workers';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { recordError } from '#lib/server/monitor.ts';
import { isValidSession, network } from '#lib/server/security.ts';

const HALF_YEAR = 180 * 86400;

export const handle: Handle = async ({ event, resolve }) => {
	const { url, request } = event;
	// SvelteKit decodifica la dirección al elegir la ruta: /%72evisar también es /revisar.
	const route = event.route.id ?? url.pathname;
	// Solo detrás de Cloudflare: en la computadora no hay certificado.
	if (url.protocol === 'http:' && request.headers.has('cf-ray')) {
		return new Response(null, {
			status: 308,
			headers: { location: `https://${url.host}${url.pathname}${url.search}` }
		});
	}

	if (/^\/(api|datos)\//.test(route)) {
		const { success } = await env.LIMIT.limit({ key: network(event.getClientAddress()) });
		if (!success) {
			return new Response('Demasiadas consultas. Espera un minuto.', {
				status: 429,
				headers: { 'retry-after': '60', 'content-type': 'text/plain; charset=utf-8' }
			});
		}
	}

	const isAdminPath = /^\/revisar(\/|$)/.test(route);
	event.locals.isReviewer =
		isAdminPath && (await isValidSession(env.DB, env.ADMIN_PASSWORD, event.cookies.get('sesion')));

	if (isAdminPath && !event.locals.isReviewer && route !== '/revisar/entrar') {
		return new Response(null, {
			status: 303,
			headers: { location: '/revisar/entrar', 'cache-control': 'no-store' }
		});
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'geolocation=(self), camera=(), microphone=()');
	if (url.protocol === 'https:') {
		response.headers.set('strict-transport-security', `max-age=${HALF_YEAR}`);
	}
	const isTracking = route.startsWith('/seguimiento/');
	// El enlace es la llave: no debe llegar a otros sitios ni a los buscadores.
	if (isTracking) response.headers.set('referrer-policy', 'no-referrer');
	if (isAdminPath || isTracking) response.headers.set('cache-control', 'no-store');
	if (isAdminPath || isTracking || env.IS_STAGING) {
		response.headers.set('x-robots-tag', 'noindex');
	}
	return response;
};

export const handleError: HandleServerError = async ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	const route = event.route.id ?? 'sin ruta';
	const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
	console.error({ route, method: event.request.method, message, stack: (error as Error)?.stack });
	try {
		await recordError(env.DB, 'servidor', route, message);
	} catch (cause) {
		// Si falla la base, /salud lo avisa por su cuenta.
		console.error('No se pudo guardar el error:', cause);
	}
};
