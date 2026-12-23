import { env } from 'cloudflare:workers';
import type { Handle } from '@sveltejs/kit/hooks';
import { isValidSession } from '#lib/server/security.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const isAdminPath = /^\/revisar(\/|$)/.test(event.url.pathname);
	event.locals.isReviewer =
		isAdminPath && (await isValidSession(env.DB, env.ADMIN_PASSWORD, event.cookies.get('sesion')));

	if (isAdminPath && !event.locals.isReviewer && event.url.pathname !== '/revisar/entrar') {
		return new Response(null, {
			status: 303,
			headers: { location: '/revisar/entrar', 'cache-control': 'no-store' }
		});
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'geolocation=(self), camera=(), microphone=()');
	const isTracking = event.url.pathname.startsWith('/seguimiento/');
	// El enlace es la llave: no debe llegar a otros sitios ni a los buscadores.
	if (isTracking) response.headers.set('referrer-policy', 'no-referrer');
	if (isAdminPath || isTracking) {
		response.headers.set('cache-control', 'no-store');
		response.headers.set('x-robots-tag', 'noindex');
	}
	return response;
};
