import { expect, test } from '@playwright/test';
import { fillReport, findOverflow } from './ayudas.ts';

test('se puede ver el sitio y reportar', async ({ page }) => {
	const failures: string[] = [];
	page.on('pageerror', (error) => failures.push(error.message));

	for (const path of ['/', '/panorama', '/acerca', '/reportar']) {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		expect(await findOverflow(page), path).toEqual([]);
	}
	await fillReport(page, 'Prueba de dispositivo');
	await page.getByRole('button', { name: 'Enviar reporte' }).click();
	await expect(page.getByRole('heading', { name: 'Tu reporte está en revisión' })).toBeVisible();
	expect(failures).toEqual([]);
});
