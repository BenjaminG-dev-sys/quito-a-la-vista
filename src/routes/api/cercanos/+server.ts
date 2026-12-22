import { env } from 'cloudflare:workers';
import { error, json } from '@sveltejs/kit';
import { isInQuito } from '#lib/geo/quito.ts';
import { isKind } from '#lib/reports.ts';
import { findNearby } from '#lib/server/reports.ts';

export async function GET({ url }) {
	const kind = url.searchParams.get('tipo');
	const lat = Number(url.searchParams.get('lat') ?? NaN);
	const lng = Number(url.searchParams.get('lng') ?? NaN);
	if (!isKind(kind) || !isInQuito(lat, lng))
		error(400, 'Indica un tipo y un punto dentro de Quito.');
	const nearby = await findNearby(env.DB, kind, lat, lng);
	return json(nearby.map(({ report, meters }) => ({ id: report.id, place: report.place, meters })));
}
