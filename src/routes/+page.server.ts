import { env } from 'cloudflare:workers';
import { readFilter } from '#lib/server/filter.ts';
import { listPublic } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 25;

export const load: PageServerLoad = async ({ url }) => {
	const filter = readFilter(url);
	const reports = await listPublic(env.DB, filter);
	const pages = Math.max(1, Math.ceil(reports.length / PAGE_SIZE));
	const page = Math.min(pages, Math.max(1, Number(url.searchParams.get('pagina')) || 1));

	return {
		...filter,
		page,
		pages,
		total: reports.length,
		reports: reports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
		points: reports.map(({ id, kind, state, lat, lng }) => ({ id, kind, state, lat, lng }))
	};
};
