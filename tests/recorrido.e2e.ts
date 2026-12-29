import { expect, test, type Page } from '@playwright/test';
import { fillReport, findOverflow, login } from './ayudas.ts';

/** Una foto blanca con una "placa" roja en el centro. */
async function makePhoto(page: Page) {
	const base64 = await page.evaluate(() => {
		const canvas = document.createElement('canvas');
		canvas.width = 400;
		canvas.height = 300;
		const context = canvas.getContext('2d')!;
		context.fillStyle = 'white';
		context.fillRect(0, 0, 400, 300);
		context.fillStyle = 'red';
		context.fillRect(150, 120, 100, 60);
		return canvas.toDataURL('image/jpeg').split(',')[1];
	});
	return { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') };
}

test('reportar, revisar, publicar, confirmar y arreglar', async ({ page, browser }) => {
	await fillReport(page, 'Calle de la prueba');
	await page.getByLabel('Foto').setInputFiles(await makePhoto(page));
	await expect(page.getByAltText('Vista previa de tu foto')).toBeVisible();
	await page.getByLabel('Descripción').fill('Hueco profundo');
	await page.context().grantPermissions(['geolocation']);
	// A unos 100 metros del punto.
	await page.context().setGeolocation({ latitude: -0.2209, longitude: -78.5123, accuracy: 10 });
	await page.getByLabel('Estoy en el lugar ahora').check();
	await expect(page.getByText('Comprobado.')).toBeVisible();
	// Si el punto cambia a otro sitio, la comprobación deja de valer.
	await page.getByLabel('Latitud').fill('-0.21000');
	await expect(page.getByText('Tu ubicación no coincide')).toBeVisible();
	await page.getByLabel('Latitud').fill('-0.22010');
	await expect(page.getByText('Comprobado.')).toBeVisible();
	const fields = await page
		.locator('form')
		.evaluate((form: HTMLFormElement) =>
			[...new FormData(form)].map(([name, value]) => `${name}=${value}`)
		);
	expect(fields).toContain('en_lugar=si');
	expect(fields.join(), 'la ubicación de la persona no se envía').not.toContain('0.2209');
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();
	const tracking = page.url();
	expect(tracking).toMatch(/\/seguimiento\/[0-9a-f-]{36}$/);

	// Nadie más lo ve todavía.
	for (const path of ['/reporte/1', '/fotos/1']) {
		expect((await page.request.get(path)).status()).toBe(404);
	}
	expect(await (await page.request.get('/datos/reportes.csv')).text()).not.toContain('prueba');
	await page.goto('/');
	await expect(page.getByText('Calle de la prueba')).toHaveCount(0);

	const reviewer = await (await browser.newContext()).newPage();
	await login(reviewer);
	await expect(reviewer.getByText('tiene foto, enviado desde el lugar')).toBeVisible();
	await reviewer.getByRole('link', { name: 'Revisar' }).click();
	const canvas = reviewer.getByLabel('Foto del reporte.', { exact: false });
	await expect(reviewer.getByRole('button', { name: 'Publicar' })).toBeEnabled();
	await canvas.scrollIntoViewIfNeeded();
	const box = (await canvas.boundingBox())!;
	await reviewer.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
	await reviewer.mouse.down();
	await reviewer.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, { steps: 4 });
	await reviewer.mouse.up();
	await expect(reviewer.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
	// Mientras se dibuja, la copia anterior ya no se puede publicar.
	const publish = reviewer.getByRole('button', { name: 'Publicar' });
	await expect(publish).toBeEnabled();
	await reviewer.mouse.move(box.x + 5, box.y + 5);
	await reviewer.mouse.down();
	await expect(publish).toBeDisabled();
	await reviewer.mouse.up();
	await expect(publish).toBeEnabled();

	// Una sesión vencida o un corte no borran lo editado.
	await reviewer.getByLabel('Calle o referencia').fill('Calle de la prueba, editada');
	await reviewer.getByLabel('No se ven caras ni placas').check();
	const cookies = await reviewer.context().cookies();
	await reviewer.context().clearCookies();
	await publish.click();
	await expect(reviewer.getByRole('alert')).toContainText('No se guardó');
	await expect(reviewer.getByLabel('Calle o referencia')).toHaveValue(/editada/);
	await reviewer.context().addCookies(cookies);
	await reviewer.getByLabel('No se ven caras ni placas').uncheck();

	await reviewer.getByRole('button', { name: 'Publicar' }).click();
	await expect(reviewer.getByRole('alert')).toContainText('no se ven caras ni placas');
	await reviewer.getByLabel('No se ven caras ni placas').check();
	await reviewer.getByRole('button', { name: 'Publicar' }).click();
	await expect(reviewer.getByText('No hay reportes por revisar.')).toBeVisible();
	expect((await reviewer.request.get('/revisar/1/foto')).status()).toBe(404);

	await page.goto(tracking);
	await expect(page.getByRole('heading', { name: 'Tu reporte está publicado' })).toBeVisible();
	await page.goto('/');
	await page.getByRole('link', { name: /Calle de la prueba/ }).click();
	await expect(page.getByRole('heading', { name: 'Bache o hueco' })).toBeVisible();
	const center = await page
		.getByAltText('Foto del daño', { exact: false })
		.evaluate(async (image: HTMLImageElement) => {
			await image.decode();
			const canvas = document.createElement('canvas');
			canvas.width = image.naturalWidth;
			canvas.height = image.naturalHeight;
			const context = canvas.getContext('2d')!;
			context.drawImage(image, 0, 0);
			return [...context.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data];
		});
	expect(center[0], 'la placa roja debe quedar cubierta').toBeLessThan(80);

	await page.getByLabel('Estoy en el lugar ahora').first().check();
	await expect(page.getByText('Comprobado.')).toBeVisible();
	await page.getByRole('button', { name: 'Yo también lo vi' }).click();
	await expect(page.getByText('Dijiste que sigue ahí.')).toBeVisible();
	await expect(page.getByText('1 desde el lugar')).toBeVisible();
	await expect(page.getByLabel('Estoy en el lugar ahora').first()).toBeChecked();
	await expect(page.getByText('Tu ubicación no coincide')).toHaveCount(0);

	await page.context().setOffline(true);
	await page.getByRole('button', { name: 'Yo también lo vi' }).click();
	await expect(page.getByText('No pudimos enviar tu respuesta.')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Bache o hueco' })).toBeVisible();
	await page.context().setOffline(false);

	// Otra persona en la misma conexión no suma; desde otra conexión, sí.
	for (const accepted of [false, true]) {
		const context = await browser.newContext({
			extraHTTPHeaders: accepted ? { 'CF-Connecting-IP': '203.0.113.7' } : {}
		});
		const neighbor = await context.newPage();
		await neighbor.goto('/reporte/1');
		await neighbor.getByRole('button', { name: 'Yo también lo vi' }).click();
		await expect(
			neighbor.getByText(
				accepted ? 'Dijiste que sigue ahí.' : 'Hoy ya se respondió desde tu conexión'
			)
		).toBeVisible();
		await neighbor.reload();
		await expect(neighbor.getByText('Confirmado por vecinos')).toHaveCount(accepted ? 1 : 0);
		await context.close();
	}
	await page.reload();
	await expect(page.getByText('Confirmado por vecinos')).toBeVisible();
	await page.getByRole('button', { name: 'Ya lo arreglaron' }).click();
	await expect(page.getByText('Una persona lo comprobará.')).toBeVisible();

	await page.getByText('Enviar una foto').click();
	await page.getByRole('button', { name: 'Enviar foto' }).click();
	await expect(page.getByText('Elige una foto.')).toBeVisible();
	await page.getByLabel('Muestra cómo quedó').setInputFiles(await makePhoto(page));
	await expect(page.getByAltText('Vista previa de tu foto')).toBeVisible();
	await page.getByRole('button', { name: 'Enviar foto' }).click();
	await expect(page.getByText('Recibimos tu foto.')).toBeVisible();
	for (const path of ['/fotos/arreglo/1', '/revisar/fotos/1/imagen']) {
		const response = await page.request.get(path, { maxRedirects: 0 });
		expect([303, 404], path).toContain(response.status());
	}

	await reviewer.goto('/revisar?ver=publicados');
	await expect(reviewer.getByText('1 persona dice que ya se arregló')).toBeVisible();
	await reviewer.getByRole('link', { name: 'Fotos (1)' }).click();
	await reviewer.getByRole('link', { name: 'Revisar' }).click();
	await reviewer.getByLabel('No se ven caras ni placas').check();
	await reviewer.getByRole('button', { name: 'Publicar y marcar arreglado' }).click();
	await expect(reviewer.getByText('Publicada', { exact: true })).toBeVisible();

	await page.goto('/reporte/1');
	for (const name of ['Foto del daño', 'Foto del arreglo']) {
		const image = page.getByAltText(name, { exact: false });
		await expect(image).toBeVisible();
		expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
	}
	await expect(page.locator('.history li')).toHaveText([
		/Una persona lo reportó/,
		/Se publicó en el mapa/,
		/Una persona confirmó que seguía ahí/,
		/Se registró el arreglo/,
		/Llegó una foto del arreglo/
	]);
	await page.goto('/?estado=arreglados');
	await expect(page.getByRole('link', { name: /Calle de la prueba/ })).toBeVisible();
});

test('avisa qué falta y conserva lo escrito', async ({ page }) => {
	await page.goto('/reportar');
	await page.getByLabel('Calle o referencia').fill('No me borres');
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByText('Elige el tipo de daño.')).toBeVisible();
	await expect(page.getByText('Marca el lugar en el mapa.')).toBeVisible();
	await expect(page.getByLabel('Calle o referencia')).toHaveValue('No me borres');
});

test('se puede reportar sin JavaScript', async ({ browser }) => {
	const context = await browser.newContext({ javaScriptEnabled: false });
	const page = await context.newPage();
	await fillReport(page, 'Sin JavaScript');
	await expect(page.getByLabel('Estoy en el lugar ahora')).toHaveCount(0);
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();

	await page.goto('/?estado=todos');
	await page.getByLabel('Calle, barrio o daño').fill('PRUÉBA');
	await page.getByRole('button', { name: 'Buscar' }).click();
	await expect(page).toHaveURL(/estado=todos&buscar=/);
	await expect(page.getByText('1 reporte con «PRUÉBA»')).toBeVisible();
});

test('rechazar con motivo y avisar a quien reportó', async ({ page, browser }) => {
	await fillReport(page, 'Reporte repetido');
	await page.getByLabel('Estoy en el lugar ahora').check();
	await expect(page.getByText('No pudimos obtener tu ubicación.')).toBeVisible();
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();

	const reviewer = await (await browser.newContext()).newPage();
	reviewer.on('dialog', (dialog) => dialog.accept());
	await login(reviewer);
	await reviewer
		.getByRole('row', { name: /Reporte repetido/ })
		.getByRole('link', { name: 'Revisar' })
		.click();
	await reviewer.getByRole('button', { name: 'Rechazar' }).click();
	await expect(reviewer.getByRole('alert')).toContainText('Elige el motivo');
	await reviewer.getByLabel('Motivo').selectOption('repetido');
	await reviewer.getByRole('button', { name: 'Rechazar' }).click();
	await expect(reviewer).toHaveURL('/revisar');

	await page.reload();
	await expect(page.getByRole('heading', { name: 'No publicamos tu reporte' })).toBeVisible();
	await expect(page.getByText('Ese daño ya estaba en el mapa.')).toBeVisible();
	await expect(page.getByText('Reporte repetido')).toHaveCount(0);
});

test('el enlace de seguimiento es privado y uno falso no existe', async ({ request }) => {
	const response = await request.get(`/seguimiento/${crypto.randomUUID()}`);
	expect(response.status()).toBe(404);
	expect(response.headers()).toMatchObject({
		'referrer-policy': 'no-referrer',
		'cache-control': 'no-store',
		'x-robots-tag': 'noindex'
	});
});

test('ordena por distancia sin enviar la ubicación', async ({ page }) => {
	const urls: string[] = [];
	page.on('request', (request) => urls.push(request.url()));
	await page.goto('/?estado=todos');
	await page.getByRole('button', { name: 'Cerca de mí' }).click();
	await expect(page.getByText('No pudimos obtener tu ubicación.')).toBeVisible();

	await page.context().grantPermissions(['geolocation']);
	await page.context().setGeolocation({ latitude: -0.2291, longitude: -78.5123 });
	await page.getByRole('button', { name: 'Cerca de mí' }).click();
	await expect(page.getByText('A 1,0 km, en línea recta')).toBeVisible();
	expect(urls.some((url) => url.includes('/api/reportes'))).toBe(true);
	expect(urls.filter((url) => url.includes('0.2291'))).toEqual([]);
});

test('el panorama enlaza cada tipo con el mapa', async ({ page }) => {
	await page.goto('/panorama');
	await expect(page.getByText('Todavía no hay suficientes datos.')).toBeVisible();
	await page.getByRole('main').getByRole('link', { name: 'Baches' }).click();
	await expect(page).toHaveURL('/?tipo=bache&estado=todos');
});

test('el panel está cerrado sin contraseña', async ({ request }) => {
	const closed = ['/revisar', '/revisar/1', '/revisar/1/foto'];
	// %72 es la letra r: abre la misma ruta.
	for (const path of [...closed, '/%72evisar', '/%72evisar/1', '/%72evisar/estado']) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(303);
	}
	const data = await request.get('/%72evisar/__data.json');
	expect(await data.json()).toMatchObject({ type: 'redirect', location: '/revisar/entrar' });
	const origin = { origin: 'http://localhost:4180' };
	const change = await request.post('/revisar?/cambiar', {
		form: { id: '1', accion: 'ocultar' },
		headers: origin,
		maxRedirects: 0
	});
	expect(change.status()).toBe(303);
});

test('el mapa carga con la política de seguridad activa', async ({ page }) => {
	const blocked: string[] = [];
	page.on('console', (message) => {
		if (message.text().includes('Content Security Policy')) blocked.push(message.text());
	});
	await page.goto('/');
	await expect(page.locator('.map')).toHaveAttribute('data-status', 'listo', { timeout: 20_000 });
	expect(blocked).toEqual([]);
});

test('ninguna pantalla se desborda en un celular pequeño', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	for (const path of [
		'/',
		'/reportar',
		'/acerca',
		'/panorama',
		'/privacidad',
		'/terminos',
		'/reporte/1',
		'/revisar/entrar',
		'/no-existe'
	]) {
		await page.goto(path);
		expect(await findOverflow(page), path).toEqual([]);
	}
});
