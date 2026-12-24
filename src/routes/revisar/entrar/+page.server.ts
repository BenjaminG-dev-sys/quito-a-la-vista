import { env } from 'cloudflare:workers';
import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import { allow, createSession, safeEqual, SESSION_SECONDS } from '#lib/server/security.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.isReviewer) redirect(303, '/revisar');
	return { isConfigured: Boolean(env.ADMIN_PASSWORD) };
};

export const actions: Actions = {
	default: async ({ request, cookies, getClientAddress }) => {
		const password = env.ADMIN_PASSWORD;
		if (!password) return fail(503, { message: 'Falta configurar la contraseña del panel.' });
		if (!(await allow(env.DB, 'entrar', getClientAddress(), 5, 900))) {
			return fail(429, { message: 'Demasiados intentos. Espera 15 minutos.' });
		}
		const given = String((await readForm(request)).get('clave') ?? '');
		if (!(await safeEqual(given, password))) {
			return fail(400, { message: 'La contraseña no es correcta.' });
		}
		cookies.set('sesion', await createSession(env.DB, password), {
			path: '/revisar',
			maxAge: SESSION_SECONDS,
			sameSite: 'strict'
		});
		redirect(303, '/revisar');
	}
};
