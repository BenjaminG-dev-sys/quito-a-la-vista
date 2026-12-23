import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { getTracking } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const report = await getTracking(env.DB, params.codigo);
	if (!report) error(404, 'No encontramos un reporte con ese enlace.');
	return { report };
};
