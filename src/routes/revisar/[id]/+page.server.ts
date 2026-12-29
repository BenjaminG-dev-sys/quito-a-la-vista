import { env } from 'cloudflare:workers';
import { error, fail, redirect } from '@sveltejs/kit';
import { readForm, readText } from '#lib/server/form.ts';
import { isKind, isRejectReason } from '#lib/reports.ts';
import { storePhoto } from '#lib/server/photos.ts';
import { findNearby, getForReview, publish, reject } from '#lib/server/reports.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (!locals.isReviewer) redirect(303, '/revisar/entrar');
	const report = await getForReview(env.DB, Number(params.id));
	if (!report) error(404, 'Este reporte no existe.');
	if (report.status !== 'pendiente') redirect(303, '/revisar');
	const nearby = await findNearby(env.DB, report.kind, report.lat, report.lng);
	return {
		report: { ...report, photo_key: undefined, hasPhoto: report.photo_key !== null },
		nearby: nearby.map(({ report, meters }) => ({ id: report.id, place: report.place, meters }))
	};
};

export const actions: Actions = {
	publicar: async ({ params, request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const id = Number(params.id);
		const report = await getForReview(env.DB, id);
		if (report?.status !== 'pendiente')
			return fail(409, { message: 'Este reporte ya fue revisado.' });

		const form = await readForm(request);
		const kind = form.get('tipo');
		const place = readText(form, 'lugar');
		const description = readText(form, 'descripcion');
		if (!isKind(kind) || place.length > 120 || description.length > 500) {
			return fail(400, { message: 'Revisa el tipo y el largo de los textos.' });
		}

		let photoKey: string | null = null;
		if (report.photo_key && form.get('foto_accion') === 'publicar') {
			if (form.get('foto_revisada') !== 'si') {
				return fail(400, { message: 'Confirma que no se ven caras ni placas.' });
			}
			// Se publica una copia nueva, ya cubierta. La original nunca pasa a ser pública.
			const photo = await storePhoto(env.PHOTOS, form.get('foto'), 'publicas');
			if (photo.error !== undefined) return fail(400, { message: photo.error });
			if (!photo.key) return fail(400, { message: 'La foto aún no está lista. Intenta de nuevo.' });
			photoKey = photo.key;
		}

		if (!(await publish(env.DB, id, { kind, place, description }, photoKey))) {
			if (photoKey) await env.PHOTOS.delete(photoKey);
			return fail(409, { message: 'Este reporte ya fue revisado.' });
		}
		if (report.photo_key) await env.PHOTOS.delete(report.photo_key);
		redirect(303, '/revisar');
	},
	rechazar: async ({ params, request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		const id = Number(params.id);
		const reason = (await readForm(request)).get('motivo');
		if (!isRejectReason(reason)) return fail(400, { message: 'Elige el motivo del rechazo.' });
		const report = await getForReview(env.DB, id);
		if (report?.status !== 'pendiente')
			return fail(409, { message: 'Este reporte ya fue revisado.' });
		// Primero el archivo: si el almacén falla, el reporte sigue pendiente y se puede reintentar.
		if (report.photo_key) await env.PHOTOS.delete(report.photo_key);
		if (!(await reject(env.DB, id, reason))) {
			return fail(409, { message: 'Este reporte ya fue revisado.' });
		}
		redirect(303, '/revisar');
	}
};
