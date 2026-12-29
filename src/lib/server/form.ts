import { error } from '@sveltejs/kit';

/** Lee el formulario. Uno mal armado es un error de quien lo envía, no una falla del sitio. */
export async function readForm(request: Request) {
	try {
		return await request.formData();
	} catch {
		error(400, 'No pudimos leer el formulario.');
	}
}

/** El navegador envía cada salto de línea como dos caracteres, pero el contador muestra uno. */
export const readText = (form: FormData, name: string) =>
	String(form.get(name) ?? '')
		.replace(/\r\n?/g, '\n')
		.trim();
