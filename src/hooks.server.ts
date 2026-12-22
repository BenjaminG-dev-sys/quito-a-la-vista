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
	if (isAdminPath) {
		response.headers.set('cache-control', 'no-store');
		response.headers.set('x-robots-tag', 'noindex');
	}
	return response;
};
