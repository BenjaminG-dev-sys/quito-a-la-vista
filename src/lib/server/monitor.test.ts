import { expect, test } from 'vitest';
import { cleanMessage, parseMeasure } from './monitor.ts';

test('los mensajes de error no conservan datos de personas', () => {
	const clean = cleanMessage(
		'Falló /seguimiento/123e4567-e89b-42d3-a456-426614174000?buscar=Juana de ana@correo.ec en -0.22010 tel 0991234567'
	);
	for (const secret of ['123e4567', 'Juana', 'ana@', '0.2201', '0991234567']) {
		expect(clean).not.toContain(secret);
	}
	expect(cleanMessage('x'.repeat(900))).toHaveLength(200);
});

test.each([
	null,
	'texto',
	{ ruta: '/revisar', medida: 'visita' },
	{ ruta: '/seguimiento/abc', medida: 'visita' },
	{ ruta: '/', medida: 'otra' },
	{ ruta: '/', medida: 'lcp', valor: 'rápido' },
	{ ruta: '/', medida: 'lcp', valor: -1 },
	{ ruta: '/', medida: 'error' },
	{ ruta: 'constructor', medida: 'visita' }
])('rechaza una medida desconocida: %j', (input) => expect(parseMeasure(input)).toBeNull());
