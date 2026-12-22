import { env } from 'cloudflare:workers';
import { error, fail, redirect } from '@sveltejs/kit';
import { isTransition, listForReview, transition, type Status } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

const TABS = {
	pendientes: ['pendiente'],
	publicados: ['publicado'],
	cerrados: ['arreglado', 'oculto', 'rechazado']
} satisfies Record<string, Status[]>;

export const load: PageServerLoad = async ({ url }) => {
	const requested = url.searchParams.get('ver') ?? '';
	const tab = Object.hasOwn(TABS, requested) ? (requested as keyof typeof TABS) : 'pendientes';
	return { tab, reports: await listForReview(env.DB, TABS[tab]) };
};

export const actions: Actions = {
	cambiar: async ({ request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const form = await request.formData();
		const action = form.get('accion');
		if (!isTransition(action)) return fail(400, { message: 'Esa acción no existe.' });
		if (!(await transition(env.DB, Number(form.get('id')), action))) {
			return fail(409, { message: 'Ese reporte ya cambió. Actualiza la página.' });
		}
		return { saved: true };
	},
	salir: ({ cookies }) => {
		cookies.delete('sesion', { path: '/revisar' });
		redirect(303, '/');
	}
};
