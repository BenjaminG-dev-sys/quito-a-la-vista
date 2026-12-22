import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const password = /ADMIN_PASSWORD=(.+)/.exec(readFileSync('.dev.vars', 'utf8'))![1].trim();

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

async function fillReport(page: Page, place: string) {
	await page.goto('/reportar');
	await page.getByRole('radio', { name: 'Bache o hueco' }).check({ force: true });
	await page.getByText('Escribir las coordenadas').click();
	await page.getByLabel('Latitud').fill('-0.22010');
	await page.getByLabel('Longitud').fill('-78.51230');
	await page.getByLabel('Calle o referencia').fill(place);
}

async function login(page: Page) {
	await page.goto('/revisar');
	await expect(page).toHaveURL('/revisar/entrar');
	await page.getByLabel('Contraseña').fill(password);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page.getByRole('heading', { name: 'Panel de revisión' })).toBeVisible();
	await expect(page).toHaveURL('/revisar');
}

test('reportar, revisar, publicar, confirmar y arreglar', async ({ page, browser }) => {
	await fillReport(page, 'Calle de la prueba');
	await page.getByLabel('Foto').setInputFiles(await makePhoto(page));
	await expect(page.getByAltText('Vista previa de tu foto')).toBeVisible();
	await page.getByLabel('Descripción').fill('Hueco profundo');
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Recibimos tu reporte' })).toBeVisible();

	// Nadie más lo ve todavía.
	for (const path of ['/reporte/1', '/fotos/1']) {
		expect((await page.request.get(path)).status()).toBe(404);
	}
	expect(await (await page.request.get('/datos/reportes.csv')).text()).not.toContain('prueba');
	await page.goto('/');
	await expect(page.getByText('Calle de la prueba')).toHaveCount(0);

	const reviewer = await (await browser.newContext()).newPage();
	await login(reviewer);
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

	await reviewer.getByRole('button', { name: 'Publicar' }).click();
	await expect(reviewer.getByRole('alert')).toContainText('no se ven caras ni placas');
	await reviewer.getByLabel('No se ven caras ni placas').check();
	await reviewer.getByRole('button', { name: 'Publicar' }).click();
	await expect(reviewer.getByText('No hay reportes por revisar.')).toBeVisible();
	expect((await reviewer.request.get('/revisar/1/foto')).status()).toBe(404);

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

	await page.getByRole('button', { name: 'Yo también lo vi' }).click();
	await expect(page.getByText('Dijiste que sigue ahí.')).toBeVisible();
	await page.getByRole('button', { name: 'Ya lo arreglaron' }).click();
	await expect(page.getByText('Una persona lo comprobará.')).toBeVisible();

	await reviewer.goto('/revisar?ver=publicados');
	await expect(reviewer.getByText('1 persona dice que ya se arregló')).toBeVisible();
	await reviewer.getByRole('button', { name: 'Marcar arreglado' }).click();
	await expect(reviewer.getByText('No hay reportes publicados.')).toBeVisible();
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
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Recibimos tu reporte' })).toBeVisible();
});

test('el panel está cerrado sin contraseña', async ({ request }) => {
	for (const path of ['/revisar', '/revisar/1', '/revisar/1/foto']) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(303);
	}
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
	for (const path of ['/', '/reportar', '/acerca', '/revisar/entrar', '/no-existe']) {
		await page.goto(path);
		const overflow = await page.evaluate(() => {
			const width = document.documentElement.clientWidth;
			return [...document.querySelectorAll('header *, main *, footer *')]
				.filter((element) => !element.closest('.map, .picker-map, .trap, .visually-hidden'))
				.filter((element) => element.getBoundingClientRect().right > width + 1)
				.map((element) => element.outerHTML.slice(0, 80));
		});
		expect(overflow, path).toEqual([]);
	}
});
