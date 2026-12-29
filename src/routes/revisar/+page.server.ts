import { env } from 'cloudflare:workers';
import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import {
	countPendingFixPhotos,
	deleteFixPhoto,
	getFixPhoto,
	listFixPhotos
} from '#lib/server/repairs.ts';
import { isTransition, listForReview, transition, type Status } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

const TABS = {
	pendientes: ['pendiente'],
	publicados: ['publicado'],
	cerrados: ['arreglado', 'oculto', 'rechazado'],
	fotos: []
} satisfies Record<string, Status[]>;

export const load: PageServerLoad = async ({ url, locals }) => {
	if (!locals.isReviewer) redirect(303, '/revisar/entrar');
	const requested = url.searchParams.get('ver') ?? '';
	const tab = Object.hasOwn(TABS, requested) ? (requested as keyof typeof TABS) : 'pendientes';
	return {
		tab,
		reports: tab === 'fotos' ? [] : await listForReview(env.DB, TABS[tab]),
		photos:
			tab === 'fotos'
				? (await listFixPhotos(env.DB)).map((photo) => ({ ...photo, photoKey: undefined }))
				: [],
		pendingPhotos: await countPendingFixPhotos(env.DB)
	};
};

export const actions: Actions = {
	cambiar: async ({ request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const form = await readForm(request);
		const action = form.get('accion');
		if (!isTransition(action)) return fail(400, { message: 'Esa acción no existe.' });
		if (!(await transition(env.DB, Number(form.get('id')), action))) {
			return fail(409, { message: 'Ese reporte ya cambió. Actualiza la página.' });
		}
		return { saved: true };
	},
	quitar: async ({ request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const id = Number((await readForm(request)).get('id'));
		const photo = await getFixPhoto(env.DB, id);
		if (photo) await env.PHOTOS.delete(photo.photoKey);
		await deleteFixPhoto(env.DB, id);
		return { saved: true };
	},
	salir: ({ cookies }) => {
		cookies.delete('sesion', { path: '/revisar' });
		redirect(303, '/');
	}
};
