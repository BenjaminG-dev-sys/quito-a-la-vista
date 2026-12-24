import { env } from 'cloudflare:workers';
import { json } from '@sveltejs/kit';
import { countRecentFailures } from '#lib/server/monitor.ts';

const headers = { 'cache-control': 'no-store' };

export async function GET() {
	try {
		await env.DB.prepare('select 1 from public_reports limit 1').first();
		return json(
			{ estado: 'ok', fallas_ultima_hora: await countRecentFailures(env.DB) },
			{ headers }
		);
	} catch (error) {
		console.error('La base de datos no responde o le faltan migraciones:', error);
		return json({ estado: 'sin base de datos' }, { status: 503, headers });
	}
}
