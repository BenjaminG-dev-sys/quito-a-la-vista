import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { toCsv, toGeoJson } from './export.ts';
import {
	addSignal,
	createReport,
	findNearby,
	getPublic,
	listPublic,
	parseReport,
	publicPhotoKey,
	publish,
	reject,
	transition,
	type NewReport
} from './reports.ts';
import { isInQuito } from '../geo/quito.ts';
import { allow, createSession, isValidSession } from './security.ts';

let platform: Awaited<ReturnType<typeof getPlatformProxy<Cloudflare.Env>>>;
let db: D1Database;

beforeAll(async () => {
	platform = await getPlatformProxy<Cloudflare.Env>({ persist: false });
	db = platform.env.DB;
	const directory = new URL('../../../db/migrations/', import.meta.url);
	for (const name of readdirSync(directory).sort()) {
		const statements = readFileSync(new URL(name, directory), 'utf8').split(/;\s*\n/);
		await db.batch(statements.filter((text) => text.trim()).map((text) => db.prepare(text)));
	}
}, 60_000);

beforeEach(() =>
	db.batch(['signals', 'reports', 'attempts'].map((name) => db.prepare(`delete from ${name}`)))
);
afterAll(() => platform.dispose());

const report: NewReport = {
	kind: 'bache',
	lat: -0.2201,
	lng: -78.5123,
	place: 'Calle de prueba',
	description: 'Hueco grande'
};

async function published(overrides: Partial<NewReport> = {}, photoKey: string | null = null) {
	const id = (await createReport(db, { ...report, ...overrides }, null))!;
	expect(await publish(db, id, { ...report, ...overrides }, photoKey)).toBe(true);
	return id;
}

describe('privacidad', () => {
	test('un reporte pendiente no aparece por ningún camino público', async () => {
		const id = (await createReport(db, report, 'pendientes/a.jpg'))!;
		expect(await listPublic(db)).toEqual([]);
		expect(await getPublic(db, id)).toBeNull();
		expect(await publicPhotoKey(db, id)).toBeNull();
		expect(await findNearby(db, 'bache', report.lat, report.lng)).toEqual([]);
		expect(await addSignal(db, id, 'alguien', 'sigue')).toBe(false);
	});

	test('rechazar borra el texto y ocultar retira el reporte', async () => {
		const rejected = (await createReport(db, report, 'pendientes/a.jpg'))!;
		expect(await reject(db, rejected)).toBe(true);
		const row = await db
			.prepare('select place, description, photo_key from reports where id = ?')
			.bind(rejected)
			.first();
		expect(row).toEqual({ place: '', description: '', photo_key: null });

		const hidden = await published({}, 'publicas/a.jpg');
		expect(await transition(db, hidden, 'ocultar')).toBe(true);
		expect(await getPublic(db, hidden)).toBeNull();
		expect(await publicPhotoKey(db, hidden)).toBeNull();
	});
});

describe('ciclo de un reporte', () => {
	test('no se puede publicar dos veces ni saltar pasos', async () => {
		const id = await published();
		expect(await publish(db, id, report, null)).toBe(false);
		expect(await reject(db, id)).toBe(false);
		expect(await transition(db, id, 'reabrir')).toBe(false);
	});

	test('arreglado y reabierto cambian el estado y la fecha', async () => {
		const id = await published();
		await transition(db, id, 'arreglar');
		expect(await getPublic(db, id)).toMatchObject({ state: 'arreglado' });
		expect((await getPublic(db, id))?.fixedAt).toBeTypeOf('number');
		await transition(db, id, 'reabrir');
		expect(await getPublic(db, id)).toMatchObject({ state: 'abierto', fixedAt: null });
	});

	test('pasa a sin confirmar a los 60 días y vuelve si alguien lo confirma', async () => {
		const id = await published();
		const age = (days: number) =>
			db
				.prepare('update reports set last_seen_at = unixepoch() - ? where id = ?')
				.bind(days * 86400, id)
				.run();
		await age(59);
		expect((await getPublic(db, id))?.state).toBe('abierto');
		await age(61);
		expect((await getPublic(db, id))?.state).toBe('sin_confirmar');
		await addSignal(db, id, 'vecina', 'sigue');
		expect((await getPublic(db, id))?.state).toBe('abierto');
	});

	test('cada navegador cuenta una vez y puede cambiar su respuesta', async () => {
		const id = await published();
		await addSignal(db, id, 'a', 'sigue');
		await addSignal(db, id, 'a', 'sigue');
		await addSignal(db, id, 'b', 'sigue');
		expect((await getPublic(db, id))?.confirmations).toBe(2);
		await addSignal(db, id, 'a', 'arreglado');
		expect((await getPublic(db, id))?.confirmations).toBe(1);
	});
});

test('filtra por tipo y estado', async () => {
	const pothole = await published();
	const leak = await published({ kind: 'fuga_agua' });
	await transition(db, leak, 'arreglar');
	const ids = async (filter: Parameters<typeof listPublic>[1]) =>
		(await listPublic(db, filter)).map(({ id }) => id);
	expect(await ids({ state: 'abiertos' })).toEqual([pothole]);
	expect(await ids({ state: 'arreglados' })).toEqual([leak]);
	expect(await ids({ kind: 'fuga_agua', state: 'todos' })).toEqual([leak]);
});

test('encuentra duplicados cercanos del mismo tipo', async () => {
	const id = await published();
	const nearby = await findNearby(db, 'bache', report.lat + 0.0003, report.lng);
	expect(nearby).toMatchObject([{ report: { id }, meters: 33 }]);
	expect(await findNearby(db, 'bache', report.lat + 0.001, report.lng)).toEqual([]);
	expect(await findNearby(db, 'luminaria', report.lat, report.lng)).toEqual([]);
});

describe('formulario', () => {
	const form = (values: Record<string, string>) => {
		const data = new FormData();
		const base = { tipo: 'bache', lat: '-0.2201', lng: '-78.5123' };
		for (const [key, value] of Object.entries({ ...base, ...values })) data.set(key, value);
		return parseReport(data);
	};

	test('acepta un reporte válido y redondea a un metro', () => {
		expect(form({ lat: '-0.220123456', lugar: ' La Ronda ' }).report).toEqual({
			...report,
			lat: -0.22012,
			place: 'La Ronda',
			description: ''
		});
	});

	test.each([
		['tipo desconocido', { tipo: 'otro' }, 'kind'],
		['sin punto', { lat: '' }, 'lat'],
		['punto que no es número', { lat: 'abc' }, 'lat'],
		['Guayaquil', { lat: '-2.19', lng: '-79.9' }, 'lat'],
		['Sangolquí', { lat: '-0.33', lng: '-78.447' }, 'lat'],
		['referencia larga', { lugar: 'a'.repeat(121) }, 'place'],
		['descripción larga', { descripcion: 'a'.repeat(501) }, 'description']
	])('rechaza: %s', (_, values, field) => {
		const result = form(values as unknown as Record<string, string>);
		expect(result.report).toBeUndefined();
		expect(Object.keys(result.errors!)).toEqual([field]);
	});
});

describe('seguridad', () => {
	test('limita intentos por conexión y se renueva con el tiempo', async () => {
		const attempt = (address: string, now: number) => allow(db, 'x', address, 2, 60, now);
		expect(await attempt('1.1.1.1', 600)).toBe(true);
		expect(await attempt('1.1.1.1', 601)).toBe(true);
		expect(await attempt('1.1.1.1', 602)).toBe(false);
		expect(await attempt('2.2.2.2', 602)).toBe(true);
		expect(await attempt('1.1.1.1', 660)).toBe(true);
		const { results } = await db.prepare('select key from attempts').all<{ key: string }>();
		expect(results.every(({ key }) => /^[0-9a-f]{64}$/.test(key))).toBe(true);
	});

	test('la sesión vence, no se puede alterar y cae al cambiar la contraseña', async () => {
		const token = await createSession(db, 'clave', 0);
		const check = (password: string | undefined, value: string, now = 1) =>
			isValidSession(db, password, value, now);
		expect(await check('clave', token)).toBe(true);
		expect(await check('otra', token)).toBe(false);
		expect(await check(undefined, token)).toBe(false);
		expect(await check('clave', token, 13 * 3600 * 1000)).toBe(false);
		expect(await check('clave', `9${token}`)).toBe(false);
		expect(await check('clave', 'NaN.x')).toBe(false);
	});
});

test('las descargas son seguras y completas', async () => {
	await published({ place: '=1+1', description: 'Dice "cuidado", y más' });
	const reports = await listPublic(db);
	const csv = toCsv(reports);
	expect(csv).toContain(`'=1+1,"Dice ""cuidado"", y más"`);
	const [header, row] = csv.trim().split('\r\n');
	expect(header.split(',')).toHaveLength(14);
	expect(row).toMatch(/,-0\.2201,-78\.5123$/);
	expect(toGeoJson(reports).features[0].geometry.coordinates).toEqual([-78.5123, -0.2201]);
});

test('los reportes de prensa están en Quito, citan su nota y no se repiten', async () => {
	const file = new URL('../../../db/reportes-prensa.sql', import.meta.url);
	const load = db.prepare(readFileSync(file, 'utf8'));
	await load.run();
	const reports = await listPublic(db);
	expect(reports.length).toBeGreaterThan(20);
	for (const report of reports) {
		expect(isInQuito(report.lat, report.lng), report.place).toBe(true);
		expect(report.source?.url, report.place).toMatch(/^https:/);
		expect(report.lastSeenAt, report.place).toBeGreaterThanOrEqual(report.createdAt);
	}
	await load.run();
	expect(await listPublic(db)).toHaveLength(reports.length);
});
