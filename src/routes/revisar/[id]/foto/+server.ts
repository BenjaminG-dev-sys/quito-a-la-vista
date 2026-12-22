import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { getForReview } from '#lib/server/reports.ts';

export async function GET({ params, locals }) {
	if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
	const report = await getForReview(env.DB, Number(params.id));
	const key = report?.status === 'pendiente' ? report.photo_key : null;
	const photo = key ? await env.PHOTOS.get(key) : null;
	if (!photo) error(404, 'Este reporte no tiene una foto por revisar.');
	return new Response(photo.body as unknown as BodyInit, {
		headers: { 'content-type': 'image/jpeg' }
	});
}
