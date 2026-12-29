import { env } from 'cloudflare:workers';
import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import { storePhoto } from '#lib/server/photos.ts';
import { deleteFixPhoto, getFixPhoto, publishFixPhoto } from '#lib/server/repairs.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.isReviewer) redirect(303, '/revisar/entrar');
	const photo = await getFixPhoto(env.DB, Number(params.id));
	if (!photo) error(404, 'Esta foto no existe.');
	if (photo.publishedAt) redirect(303, '/revisar?ver=fotos');
	return { photo: { ...photo, photoKey: undefined } };
};

export const actions: Actions = {
	publicar: async ({ params, request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const id = Number(params.id);
		const item = await getFixPhoto(env.DB, id);
		if (!item || item.publishedAt) return fail(409, { message: 'Esta foto ya fue revisada.' });

		const form = await readForm(request);
		if (form.get('foto_revisada') !== 'si') {
			return fail(400, { message: 'Confirma que no se ven caras ni placas.' });
		}
		// Se publica una copia nueva, ya cubierta. La original nunca pasa a ser pública.
		const copy = await storePhoto(env.PHOTOS, form.get('foto'), 'publicas');
		if (copy.error !== undefined) return fail(400, { message: copy.error });
		if (!copy.key) return fail(400, { message: 'La foto aún no está lista. Intenta de nuevo.' });
		if (!(await publishFixPhoto(env.DB, id, copy.key))) {
			await env.PHOTOS.delete(copy.key);
			return fail(409, { message: 'La foto ya fue revisada o el reporte no es público.' });
		}
		await env.PHOTOS.delete(item.photoKey);
		redirect(303, '/revisar?ver=fotos');
	},
	borrar: async ({ params, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const id = Number(params.id);
		const item = await getFixPhoto(env.DB, id);
		// Primero el archivo: si el almacén falla, la foto sigue en la lista y se puede reintentar.
		if (item) await env.PHOTOS.delete(item.photoKey);
		await deleteFixPhoto(env.DB, id);
		redirect(303, '/revisar?ver=fotos');
	}
};
