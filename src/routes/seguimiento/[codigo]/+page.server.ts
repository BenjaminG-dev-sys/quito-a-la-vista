import { env } from 'cloudflare:workers';
import { error, redirect } from '@sveltejs/kit';
import { eraseByTracking, getTracking, photosByTracking } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const report = await getTracking(env.DB, params.codigo);
	if (!report) error(404, 'No encontramos un reporte con ese enlace.');
	return { report };
};

export const actions: Actions = {
	borrar: async ({ params }) => {
		// Primero los archivos: si el almacén falla, el enlace sigue sirviendo para reintentar.
		const photos = await photosByTracking(env.DB, params.codigo);
		if (photos.length) await env.PHOTOS.delete(photos);
		const erased = await eraseByTracking(env.DB, params.codigo);
		if (!erased) error(404, 'No encontramos un reporte con ese enlace.');
		// Una foto pudo llegar entre los dos pasos.
		const late = erased.filter((key) => !photos.includes(key));
		if (late.length) await env.PHOTOS.delete(late);
		redirect(303, '/reportar/borrado');
	}
};
