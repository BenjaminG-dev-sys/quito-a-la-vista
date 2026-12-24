import { isVital, rate, VITALS, type Vital } from '#lib/vitals.ts';

/** Solo se cuentan estas páginas. Las direcciones completas nunca se guardan. */
export const PAGES: Record<string, string> = {
	'/': 'Mapa',
	'/reporte/[id]': 'Ficha de un daño',
	'/reportar': 'Reportar',
	'/seguimiento/[codigo]': 'Seguimiento',
	'/panorama': 'Panorama',
	'/acerca': 'Cómo funciona',
	'/privacidad': 'Privacidad',
	'/terminos': 'Términos'
};

const METRIC_DAYS = 400;
const ERROR_SECONDS = 30 * 86400;
const MAX_BROWSER_ERRORS = 200;

const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

export type Measure = { route: string } & (
	{ name: 'visita' } | { name: Vital; value: number } | { name: 'error'; message: string }
);

/** Lee lo que envía el navegador. Devuelve null si no es una medida conocida. */
export function parseMeasure(input: unknown): Measure | null {
	if (typeof input !== 'object' || input === null) return null;
	const { ruta: route, medida: name, valor: value } = input as Record<string, unknown>;
	if (typeof route !== 'string' || !Object.hasOwn(PAGES, route)) return null;
	if (name === 'visita') return { route, name };
	if (name === 'error' && typeof value === 'string' && value)
		return { route, name, message: value };
	if (isVital(name) && typeof value === 'number' && value >= 0) return { route, name, value };
	return null;
}

export async function recordMeasure(db: D1Database, measure: Measure) {
	if (measure.name === 'error') {
		return recordError(db, 'navegador', measure.route, measure.message);
	}
	const name =
		'value' in measure ? `${measure.name}_${rate(measure.name, measure.value)}` : 'visita';
	await db.batch([
		db
			.prepare(
				`insert into metrics (day, name, route, count) values (?, ?, ?, 1)
				 on conflict (day, name, route) do update set count = count + 1`
			)
			.bind(today(), name, measure.route),
		db
			.prepare('delete from metrics where day < ?')
			.bind(today(Date.now() - METRIC_DAYS * 86400_000))
	]);
}

/** Quita lo que podría identificar a alguien: enlaces privados, correos, ubicaciones y búsquedas. */
export const cleanMessage = (message: string) =>
	message
		.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '[código]')
		.replace(/[^\s@]+@[^\s@]+/g, '[correo]')
		.replace(/\?[^\s'")]*/g, '')
		.replace(/-?\d+\.\d{3,}|\d{5,}/g, '[número]')
		.slice(0, 200);

export async function recordError(
	db: D1Database,
	origin: 'servidor' | 'navegador',
	route: string,
	rawMessage: string
) {
	const message = cleanMessage(rawMessage);
	await db.batch([
		// Cualquiera puede inventar errores del navegador: el tope evita que llenen la base.
		db
			.prepare(
				`insert into errors (fingerprint, origin, route, message)
				 select ?1, ?2, ?3, ?4
				 where ?2 = 'servidor'
					or exists (select 1 from errors where fingerprint = ?1)
					or (select count(*) from errors where origin = 'navegador') < ${MAX_BROWSER_ERRORS}
				 on conflict (fingerprint) do update set count = count + 1, last_seen = unixepoch()`
			)
			.bind(`${origin} ${route} ${message}`, origin, route, message),
		db.prepare(`delete from errors where last_seen < unixepoch() - ${ERROR_SECONDS}`)
	]);
}

/** Fallas distintas del servidor en la última hora. Es lo que dispara la alerta. */
export const countRecentFailures = async (db: D1Database) =>
	(await db
		.prepare(
			`select count(*) as total from errors
			 where origin = 'servidor' and last_seen > unixepoch() - 3600`
		)
		.first<number>('total')) ?? 0;

export const resolveError = (db: D1Database, fingerprint: string) =>
	db.prepare('delete from errors where fingerprint = ?').bind(fingerprint).run();

export async function getStatus(db: D1Database, days = 30) {
	const since = today(Date.now() - (days - 1) * 86400_000);
	const [metrics, errors] = await db.batch([
		db
			.prepare(
				'select name, route, sum(count) as total from metrics where day >= ? group by name, route'
			)
			.bind(since),
		db.prepare('select * from errors order by origin desc, last_seen desc limit 50')
	]);
	const rows = metrics.results as { name: string; route: string; total: number }[];
	const total = (name: string) =>
		rows.filter((row) => row.name === name).reduce((sum, row) => sum + row.total, 0);

	return {
		days,
		visits: rows
			.filter(({ name }) => name === 'visita')
			.map(({ route, total }) => ({ page: PAGES[route] ?? route, total }))
			.sort((a, b) => b.total - a.total),
		vitals: (Object.keys(VITALS) as Vital[]).map((vital) => {
			const good = total(`${vital}_buena`);
			const samples = good + total(`${vital}_regular`) + total(`${vital}_mala`);
			return { vital, samples, good: samples ? Math.round((good / samples) * 100) : null };
		}),
		errors: errors.results as {
			fingerprint: string;
			origin: 'servidor' | 'navegador';
			route: string;
			message: string;
			count: number;
			last_seen: number;
		}[]
	};
}
