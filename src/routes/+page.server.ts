import { env } from 'cloudflare:workers';
import { isKind } from '#lib/reports.ts';
import { listPublic, type StateFilter } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

const PAGE_SIZE = 25;
const STATES: StateFilter[] = ['abiertos', 'arreglados', 'todos'];

export const load: PageServerLoad = async ({ url }) => {
	const kindParam = url.searchParams.get('tipo');
	const kind = isKind(kindParam) ? kindParam : null;
	const state = STATES.find((name) => name === url.searchParams.get('estado')) ?? 'abiertos';
	const reports = await listPublic(env.DB, { kind, state });
	const pages = Math.max(1, Math.ceil(reports.length / PAGE_SIZE));
	const page = Math.min(pages, Math.max(1, Number(url.searchParams.get('pagina')) || 1));

	return {
		kind,
		state,
		page,
		pages,
		total: reports.length,
		reports: reports.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
		points: reports.map(({ id, kind, state, lat, lng }) => ({ id, kind, state, lat, lng }))
	};
};
