import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { publicPhotoKey } from '#lib/server/reports.ts';

export async function GET({ params }) {
	const key = await publicPhotoKey(env.DB, Number(params.id));
	const photo = key?.startsWith('publicas/') ? await env.PHOTOS.get(key) : null;
	if (!photo) error(404, 'Esta foto no está disponible.');
	return new Response(photo.body as unknown as BodyInit, {
		// Corta, para que una foto oculta deje de verse pronto.
		headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=300' }
	});
}
