import { env } from 'cloudflare:workers';
import { error, fail } from '@sveltejs/kit';
import { addSignal, getPublic, getSignal } from '#lib/server/reports.ts';
import { allow } from '#lib/server/security.ts';
import { ensureVoter, readVoter } from '#lib/server/voter.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, cookies }) => {
	const id = Number(params.id);
	const report = Number.isSafeInteger(id) ? await getPublic(env.DB, id) : null;
	if (!report) error(404, 'Este reporte no existe o ya no es público.');
	const voter = await readVoter(env.DB, cookies, id);
	return { report, signal: voter ? await getSignal(env.DB, id, voter) : null };
};

export const actions: Actions = {
	default: async ({ params, request, cookies, getClientAddress }) => {
		const kind = (await request.formData()).get('senal');
		if (kind !== 'sigue' && kind !== 'arreglado')
			return fail(400, { message: 'Elige una opción.' });
		if (!(await allow(env.DB, 'senal', getClientAddress(), 60, 3600))) {
			return fail(429, {
				message: 'Hay muchas respuestas desde tu conexión. Intenta en una hora.'
			});
		}
		const id = Number(params.id);
		if (!(await addSignal(env.DB, id, await ensureVoter(env.DB, cookies, id), kind))) {
			return fail(409, { message: 'Este reporte ya no recibe respuestas.' });
		}
		return { saved: true };
	}
};
