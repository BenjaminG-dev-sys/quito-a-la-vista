import { error } from '@sveltejs/kit';

/** Lee el formulario. Uno mal armado es un error de quien lo envía, no una falla del sitio. */
export async function readForm(request: Request) {
	try {
		return await request.formData();
	} catch {
		error(400, 'No pudimos leer el formulario.');
	}
}
