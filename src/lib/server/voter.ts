import type { Cookies } from '@sveltejs/kit';
import { getSecret, sign } from './security.ts';

/** Código irreversible de este navegador para un reporte. No sirve para seguirlo entre reportes. */
export async function readVoter(db: D1Database, cookies: Cookies, reportId: number) {
	const browser = cookies.get('vecino');
	return browser ? sign(await getSecret(db), `vecino:${reportId}:${browser}`) : null;
}

export async function ensureVoter(db: D1Database, cookies: Cookies, reportId: number) {
	if (!cookies.get('vecino')) {
		cookies.set('vecino', crypto.randomUUID(), { path: '/', maxAge: 180 * 86400 });
	}
	return (await readVoter(db, cookies, reportId))!;
}
