import { env } from 'cloudflare:workers';
import { toGeoJson } from '#lib/server/export.ts';
import { listPublic } from '#lib/server/reports.ts';

export async function GET() {
	return new Response(JSON.stringify(toGeoJson(await listPublic(env.DB))), {
		headers: {
			'content-type': 'application/geo+json; charset=utf-8',
			'content-disposition': 'attachment; filename="quito-a-la-vista.geojson"',
			'access-control-allow-origin': '*'
		}
	});
}
