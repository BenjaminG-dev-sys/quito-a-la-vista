import { env } from 'cloudflare:workers';
import { json } from '@sveltejs/kit';

export async function GET() {
	try {
		await env.DB.prepare('select 1 from public_reports limit 1').first();
		return json({ estado: 'ok' });
	} catch (error) {
		console.error('La base de datos no responde o le faltan migraciones:', error);
		return json({ estado: 'sin base de datos' }, { status: 503 });
	}
}
