import { env } from 'cloudflare:workers';
import { error, redirect } from '@sveltejs/kit';
import { eraseByTracking, getTracking } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const report = await getTracking(env.DB, params.codigo);
	if (!report) error(404, 'No encontramos un reporte con ese enlace.');
	return { report };
};

export const actions: Actions = {
	borrar: async ({ params }) => {
		const photos = await eraseByTracking(env.DB, params.codigo);
		if (!photos) error(404, 'No encontramos un reporte con ese enlace.');
		if (photos.length) await env.PHOTOS.delete(photos);
		redirect(303, '/reportar/borrado');
	}
};
