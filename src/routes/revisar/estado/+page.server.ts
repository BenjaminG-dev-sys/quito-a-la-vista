import { env } from 'cloudflare:workers';
import { error, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.ts';
import { getStatus, resolveError } from '#lib/server/monitor.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.isReviewer) redirect(303, '/revisar/entrar');
	return getStatus(env.DB);
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.isReviewer) error(403, 'Entra al panel para continuar.');
		await resolveError(env.DB, String((await readForm(request)).get('error') ?? ''));
		return { saved: true };
	}
};
