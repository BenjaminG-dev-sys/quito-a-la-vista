import { expect, test } from '@playwright/test';

test('la portada se ve bien en un celular', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('Quito a la Vista');
	await expect(page.locator('html')).toHaveAttribute('lang', 'es');
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - document.documentElement.clientWidth
	);
	expect(overflow).toBe(0);
});

test('avisa cuando la base de datos no responde, sin mostrar detalles', async ({ request }) => {
	const response = await request.get('/salud');
	expect(response.status()).toBe(503);
	expect(await response.json()).toEqual({ estado: 'sin base de datos' });
});
