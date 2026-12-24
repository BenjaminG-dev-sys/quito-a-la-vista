import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

const password = /ADMIN_PASSWORD=(.+)/.exec(readFileSync('.dev.vars', 'utf8'))![1].trim();

export async function fillReport(page: Page, place: string) {
	await page.goto('/reportar');
	await page.getByRole('radio', { name: 'Bache o hueco' }).check({ force: true });
	// Si el mapa no puede abrir, la página ya muestra estos campos: otro clic los cerraría.
	await expect(async () => {
		if (!(await page.getByLabel('Latitud').isVisible())) {
			await page.getByText('Escribir las coordenadas').click();
		}
		await expect(page.getByLabel('Latitud')).toBeVisible({ timeout: 500 });
	}).toPass();
	await page.getByLabel('Latitud').fill('-0.22010');
	await page.getByLabel('Longitud').fill('-78.51230');
	await page.getByLabel('Calle o referencia').fill(place);
}

export async function login(page: Page) {
	await page.goto('/revisar');
	await expect(page).toHaveURL('/revisar/entrar');
	await page.getByLabel('Contraseña').fill(password);
	await page.getByRole('button', { name: 'Entrar' }).click();
	await expect(page.getByRole('heading', { name: 'Panel de revisión' })).toBeVisible();
	await expect(page).toHaveURL('/revisar');
}

/** Elementos que se salen de la pantalla por la derecha. */
export const findOverflow = (page: Page) =>
	page.evaluate(() => {
		const width = document.documentElement.clientWidth;
		return [...document.querySelectorAll('header *, main *, footer *')]
			.filter((element) => !element.closest('.map, .picker-map, .trap, .visually-hidden'))
			.filter((element) => element.getBoundingClientRect().right > width + 1)
			.map((element) => element.outerHTML.slice(0, 80));
	});
