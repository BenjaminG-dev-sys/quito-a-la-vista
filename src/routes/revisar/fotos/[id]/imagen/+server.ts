import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { getFixPhoto } from '#lib/server/repairs.ts';

export async function GET({ params, locals }) {
	if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
	const item = await getFixPhoto(env.DB, Number(params.id));
	const photo = item && !item.publishedAt ? await env.PHOTOS.get(item.photoKey) : null;
	if (!photo) error(404, 'Esta foto ya no está por revisar.');
	return new Response(photo.body as unknown as BodyInit, {
		headers: { 'content-type': 'image/jpeg' }
	});
}
