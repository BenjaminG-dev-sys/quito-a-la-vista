import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillReport, login } from './ayudas.ts';

const PUBLIC_PAGES = ['/', '/panorama', '/reportar', '/acerca', '/privacidad', '/terminos'];

const routeFiles = readdirSync('src/routes', { recursive: true, encoding: 'utf8' })
	.map((path) => path.replaceAll('\\', '/'))
	.filter((path) => /\+(page\.svelte|(page\.)?server\.ts)$/.test(path));
const toRoute = (file: string) => `/${file.replace(/\/?\+[^/]+$/, '')}`;

async function expectAccessible(page: Page, path: string) {
	const { violations } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		// El mapa es de otra biblioteca, y la lista contiene lo mismo.
		.exclude('.maplibregl-map')
		.analyze();
	const summary = violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 100)}`);
	expect(summary, path).toEqual([]);
}

test('las páginas públicas son accesibles y tienen lo que piden los buscadores', async ({
	page
}) => {
	const titles = new Set<string>();
	for (const path of PUBLIC_PAGES) {
		await page.goto(path);
		await expectAccessible(page, path);
		await expect(page.locator('h1'), path).toHaveCount(1);
		await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
			'href',
			`${new URL(page.url()).origin}${path}`
		);
		for (const property of ['og:title', 'og:description', 'og:image', 'og:url']) {
			await expect(page.locator(`meta[property="${property}"]`), property).toHaveCount(1);
		}
		const description = await page.locator('meta[name=description]').getAttribute('content');
		expect(description!.length, path).toBeGreaterThan(50);
		titles.add(await page.title());
	}
	expect(titles.size).toBe(PUBLIC_PAGES.length);

	await page.goto('/no-existe');
	await expectAccessible(page, '/no-existe');
	await page.goto('/?buscar=nada-de-nada');
	await expect(page.getByText('No encontramos daños')).toBeVisible();
	await expectAccessible(page, 'búsqueda vacía');
});

test('sitemap, robots y datos estructurados', async ({ page, request }) => {
	const robots = await (await request.get('/robots.txt')).text();
	const sitemapUrl = /Sitemap: (.+)/.exec(robots)![1];
	const sitemap = await (await request.get(sitemapUrl)).text();
	const urls = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, url]) => url);
	expect(urls.length).toBeGreaterThanOrEqual(PUBLIC_PAGES.length);
	for (const url of urls) expect((await request.get(url)).status(), url).toBe(200);

	for (const [path, type] of [
		['/', 'WebSite'],
		['/acerca', 'Dataset']
	]) {
		await page.goto(path);
		const json = await page.locator('script[type="application/ld+json"]').textContent();
		expect(JSON.parse(json!)['@type']).toBe(type);
	}
	expect((await request.get('/favicon.ico')).status()).toBe(200);
	expect((await request.get('/llms.txt')).status()).toBe(200);
});

test('toda ruta del panel exige la contraseña', async ({ request, baseURL }) => {
	const routes = new Set(routeFiles.map(toRoute).filter((route) => route.startsWith('/revisar')));
	routes.delete('/revisar/entrar');
	expect(routes.size).toBeGreaterThan(5);
	for (const route of routes) {
		const path = route.replaceAll('[id]', '1');
		for (const response of [
			await request.get(path, { maxRedirects: 0 }),
			await request.post(path, { form: {}, headers: { origin: baseURL! }, maxRedirects: 0 })
		]) {
			expect(response.status(), response.url()).toBe(303);
			expect(response.headers().location, response.url()).toBe('/revisar/entrar');
		}
		// Los datos de la página también se piden aparte: solo deben traer la redirección.
		const data = await request.get(`${path}/__data.json`, { maxRedirects: 0 });
		if (data.status() === 200) {
			expect(await data.json(), data.url()).toEqual({
				type: 'redirect',
				status: 303,
				location: '/revisar/entrar'
			});
		} else expect([303, 404], data.url()).toContain(data.status());
	}
});

test('solo se puede escribir sin contraseña donde está previsto', () => {
	const writable = routeFiles
		.filter((file) =>
			/\b(actions\b|(function|const) (POST|PUT|PATCH|DELETE|fallback)\b)/.test(
				readFileSync(`src/routes/${file}`, 'utf8')
			)
		)
		.map(toRoute)
		.filter((route) => !route.startsWith('/revisar/') && route !== '/revisar');
	expect(writable.sort()).toEqual([
		'/api/medir',
		'/reportar',
		'/reporte/[id]',
		'/seguimiento/[codigo]'
	]);
});

test('en una red 3G se lee pronto, y una falla no borra lo escrito', async ({ page }) => {
	const network = await page.context().newCDPSession(page);
	await network.send('Network.enable');
	const emulate = (offline: boolean) =>
		network.send('Network.emulateNetworkConditions', {
			offline,
			latency: 300,
			downloadThroughput: (1600 * 1024) / 8,
			uploadThroughput: (750 * 1024) / 8
		});
	await emulate(false);

	const start = Date.now();
	await page.goto('/', { waitUntil: 'commit' });
	await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	expect(Date.now() - start, 'milisegundos hasta leer la lista').toBeLessThan(4000);

	await fillReport(page, 'Prueba sin conexión');
	await expect(page.getByLabel('Estoy en el lugar ahora')).toBeVisible();
	await emulate(true);
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('alert')).toContainText('No pudimos enviarlo');
	await expect(page.getByLabel('Calle o referencia')).toHaveValue('Prueba sin conexión');
	await emulate(false);
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();
});

test('si el mapa no puede abrir, se ofrecen las coordenadas', async ({ page }) => {
	await page.addInitScript(() => {
		const original = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (
			this: HTMLCanvasElement,
			...args: unknown[]
		) {
			return String(args[0]).startsWith('webgl') ? null : Reflect.apply(original, this, args);
		} as typeof original;
	});
	await page.goto('/reportar');
	await expect(page.getByLabel('Latitud')).toBeVisible();
});

test('si el servidor de mapas falla, se ofrecen las coordenadas', async ({ page }) => {
	await page.route(/openfreemap/, (route) => route.abort());
	await page.goto('/reportar');
	await expect(page.getByLabel('Latitud')).toBeVisible();
});

test('mover el mapa después de escribir las coordenadas no las cambia por otras', async ({
	page
}) => {
	await fillReport(page, 'Coordenadas escritas');
	const zoomOut = page.getByRole('button', { name: 'Alejar' });
	await zoomOut.click();
	await page.waitForTimeout(800);
	await expect(page.getByLabel('Latitud')).toHaveValue(/^-0\.2201/);
	await expect(page.getByLabel('Longitud')).toHaveValue(/^-78\.5123/);
});

test('quien reportó puede borrar su reporte', async ({ page }) => {
	await fillReport(page, 'Prueba para borrar');
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();
	const tracking = page.url();
	await page.getByText('Borrar mi reporte').click();
	await expectAccessible(page, 'seguimiento');
	await page.getByRole('button', { name: 'Borrar definitivamente' }).click();
	await expect(page.getByRole('heading', { name: 'Borramos tu reporte' })).toBeVisible();
	expect((await page.request.get(tracking)).status()).toBe(404);
});

test('una dirección mal escrita no cuenta como falla del servidor', async ({
	request,
	baseURL
}) => {
	for (const path of ['/reporte/abc', '/fotos/abc', '/fotos/arreglo/1.5', '/api/cercanos?lat=x']) {
		expect([400, 404], path).toContain((await request.get(path)).status());
	}
	const broken = await request.post('/reportar', {
		headers: { 'content-type': 'multipart/form-data', origin: baseURL! },
		data: 'roto'
	});
	expect(broken.status()).toBeLessThan(500);
	expect((await request.post('/api/medir', { data: { ruta: '/', medida: 'x' } })).status()).toBe(
		400
	);
	expect(await (await request.get('/salud')).json()).toEqual({
		estado: 'ok',
		fallas_ultima_hora: 0
	});
});

test('el panel muestra visitas y errores, y es accesible', async ({ page, browser }) => {
	const measured = () => page.waitForResponse('**/api/medir');
	// La visita contada indica que la página ya inició y escucha los errores.
	const visit = measured();
	await page.goto('/panorama');
	await visit;
	const failure = measured();
	await page.evaluate(() => {
		setTimeout(() => {
			throw new Error('Falla de prueba en /seguimiento/123e4567-e89b-42d3-a456-426614174000');
		});
	});
	await failure;
	const reviewer = await (await browser.newContext()).newPage();
	await login(reviewer);
	await expectAccessible(reviewer, '/revisar');
	await reviewer.getByRole('link', { name: 'Estado del sitio' }).click();
	await expect(reviewer.getByText('Error: Falla de prueba en /seguimiento/[código]')).toBeVisible();
	await expect(reviewer.getByText('Panorama', { exact: true }).first()).toBeVisible();
	await expectAccessible(reviewer, '/revisar/estado');
	await reviewer.getByRole('button', { name: 'Ya está resuelto' }).first().click();
	await expect(reviewer.getByText('Falla de prueba')).toHaveCount(0);
});
