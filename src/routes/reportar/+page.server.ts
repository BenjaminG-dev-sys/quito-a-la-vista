import { env } from 'cloudflare:workers';
import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import { storePhoto } from '#lib/server/photos.ts';
import { createReport, parseReport } from '#lib/server/reports.ts';
import { allow, allowPhotoToday } from '#lib/server/security.ts';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, getClientAddress }) => {
		const form = await readForm(request);
		// Campo trampa: las personas no lo ven; los programas de spam suelen llenarlo.
		if (form.get('sitio_web')) redirect(303, '/reportar/listo');

		const { values, errors, report } = parseReport(form);
		if (!report) return fail(400, { values, errors, message: 'Revisa lo que falta.' });
		if (!(await allow(env.DB, 'reportar', getClientAddress(), 10, 3600))) {
			return fail(429, {
				values,
				errors: {},
				message: 'Llegaron muchos reportes desde tu conexión. Intenta de nuevo en una hora.'
			});
		}

		const photo = await storePhoto(env.PHOTOS, form.get('foto'), 'pendientes', () =>
			allowPhotoToday(env.DB)
		);
		if (photo.error !== undefined) {
			return fail(photo.isFull ? 429 : 400, {
				values,
				errors: { photo: photo.isFull ? `${photo.error} Envía el reporte sin foto.` : photo.error },
				message: 'Revisa la foto.'
			});
		}
		let code: string;
		try {
			({ code } = await createReport(env.DB, report, photo.key));
		} catch (error) {
			if (photo.key) await env.PHOTOS.delete(photo.key);
			throw error;
		}
		redirect(303, `/seguimiento/${code}`);
	}
};
