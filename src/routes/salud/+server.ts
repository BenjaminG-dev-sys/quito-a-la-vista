import { json } from '@sveltejs/kit';
import { sql } from '#lib/server/db.ts';

export async function GET() {
	try {
		await sql`select 1 from public_reports limit 1`;
		return json({ estado: 'ok' });
	} catch (error) {
		console.error('La base de datos no responde o le faltan migraciones:', error);
		return json({ estado: 'sin base de datos' }, { status: 503 });
	}
}
