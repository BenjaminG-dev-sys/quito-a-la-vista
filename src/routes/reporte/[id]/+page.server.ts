import { env } from 'cloudflare:workers';
import { error, fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import { storePhoto } from '#lib/server/photos.ts';
import { addFixPhoto, getHistory } from '#lib/server/repairs.ts';
import { addSignal, getPublic, getSignal } from '#lib/server/reports.ts';
import { allow, allowPhotoToday } from '#lib/server/security.ts';
import { ensureVoter, readVoter } from '#lib/server/voter.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, cookies }) => {
	const id = Number(params.id);
	const report = Number.isSafeInteger(id) ? await getPublic(env.DB, id) : null;
	if (!report) error(404, 'Este reporte no existe o ya no es público.');
	const voter = await readVoter(env.DB, cookies, id);
	return {
		report,
		history: await getHistory(env.DB, report),
		signal: voter ? await getSignal(env.DB, id, voter) : null
	};
};

export const actions: Actions = {
	senal: async ({ params, request, cookies, getClientAddress }) => {
		const form = await readForm(request);
		const kind = form.get('senal');
		if (kind !== 'sigue' && kind !== 'arreglado')
			return fail(400, { message: 'Elige una opción.' });
		if (!(await allow(env.DB, 'senal', getClientAddress(), 60, 3600))) {
			return fail(429, {
				message: 'Hay muchas respuestas desde tu conexión. Intenta en una hora.'
			});
		}
		const id = Number(params.id);
		const voter = await ensureVoter(env.DB, cookies, id);
		// Cambiar la respuesta propia no suma. Con dos personas un daño queda confirmado: una sola no debe
		// lograrlo borrando sus cookies, aunque así dos vecinos con el mismo wifi no sumen el mismo día.
		if (
			!(await getSignal(env.DB, id, voter)) &&
			!(await allow(env.DB, `senal-${id}`, getClientAddress(), 1, 86400))
		) {
			return fail(429, {
				message: 'Hoy ya se respondió desde tu conexión para este daño. Intenta mañana.'
			});
		}
		if (!(await addSignal(env.DB, id, voter, kind, form.get('en_lugar') === 'si'))) {
			return fail(409, { message: 'Este reporte ya no recibe respuestas.' });
		}
		return { saved: true };
	},
	foto: async ({ params, request, getClientAddress }) => {
		const id = Number(params.id);
		const form = await readForm(request);
		if (!(await getPublic(env.DB, id))) error(404, 'Este reporte no existe o ya no es público.');
		if (
			!(await allow(env.DB, 'foto', getClientAddress(), 10, 3600)) ||
			!(await allow(env.DB, `foto-${id}`, getClientAddress(), 3, 86400))
		) {
			return fail(429, { photoError: 'Ya llegaron varias fotos desde tu conexión.' });
		}
		const photo = await storePhoto(env.PHOTOS, form.get('foto'), 'pendientes', () =>
			allowPhotoToday(env.DB)
		);
		if (photo.error !== undefined) {
			return photo.isFull
				? fail(429, { photoError: `${photo.error} Intenta mañana.` })
				: fail(400, { photoError: photo.error });
		}
		if (!photo.key) return fail(400, { photoError: 'Elige una foto.' });
		if (!(await addFixPhoto(env.DB, id, photo.key, form.get('en_lugar') === 'si'))) {
			await env.PHOTOS.delete(photo.key);
			return fail(409, { photoError: 'Ya hay varias fotos de este daño por revisar.' });
		}
		return { photoSent: true };
	}
};
