import { env } from 'cloudflare:workers';
import { toCsv } from '#lib/server/export.ts';
import { listPublic } from '#lib/server/reports.ts';

export async function GET() {
	return new Response(toCsv(await listPublic(env.DB)), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': 'attachment; filename="quito-a-la-vista.csv"'
		}
	});
}
