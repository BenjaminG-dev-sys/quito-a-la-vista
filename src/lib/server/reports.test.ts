import { readdirSync, readFileSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { toCsv, toGeoJson } from './export.ts';
import {
	addSignal,
	createReport,
	eraseByTracking,
	findNearby,
	getForReview,
	getPublic,
	getTracking,
	listForReview,
	listPublic,
	parseReport,
	photosByTracking,
	publicPhotoKey,
	publish,
	reject,
	summarize,
	transition,
	type NewReport
} from './reports.ts';
import { isOnSite } from '../geo/distance.ts';
import { matches } from '../reports.ts';
import { isInQuito } from '../geo/quito.ts';
import {
	addFixPhoto,
	countPendingFixPhotos,
	deleteFixPhoto,
	getFixPhoto,
	getHistory,
	listFixPhotos,
	publicFixPhotoKey,
	publishFixPhoto
} from './repairs.ts';
import { countRecentFailures, getStatus, recordError, recordMeasure } from './monitor.ts';
import { allow, createSession, isValidSession, network } from './security.ts';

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
	db.batch(
		['signals', 'fix_photos', 'reopenings', 'reports', 'attempts', 'metrics', 'errors'].map(
			(name) => db.prepare(`delete from ${name}`)
		)
	)
);
afterAll(() => platform.dispose());

const report: NewReport = {
	kind: 'bache',
	lat: -0.2201,
	lng: -78.5123,
	place: 'Calle de prueba',
	description: 'Hueco grande',
	isOnSite: false
};

async function published(overrides: Partial<NewReport> = {}, photoKey: string | null = null) {
	const { id } = await createReport(db, { ...report, ...overrides }, null);
	expect(await publish(db, id, { ...report, ...overrides }, photoKey)).toBe(true);
	return id;
}

/** Reportes publicados, del más antiguo al más nuevo. */
const insertMany = (total: number) =>
	db
		.prepare(
			`with recursive n(i) as (select 1 union all select i + 1 from n where i < ?)
			 insert into reports (kind, status, lat, lng, place, published_at, created_at)
			 select 'bache', 'publicado', -0.1 - (i % 1000) * 0.0001, -78.5, 'lugar ' || i, unixepoch(), 1700000000 + i
			 from n`
		)
		.bind(total)
		.run();

describe('privacidad', () => {
	test('un reporte pendiente no aparece por ningún camino público', async () => {
		const { id } = await createReport(db, report, 'pendientes/a.jpg');
		expect(await listPublic(db)).toEqual([]);
		expect(await getPublic(db, id)).toBeNull();
		expect(await publicPhotoKey(db, id)).toBeNull();
		expect(await findNearby(db, 'bache', report.lat, report.lng)).toEqual([]);
		expect(await addSignal(db, id, 'alguien', 'sigue')).toBe(false);
	});

	test('rechazar borra el texto y ocultar retira el reporte', async () => {
		const { id: rejected } = await createReport(db, report, 'pendientes/a.jpg');
		expect(await reject(db, rejected, 'otro')).toBe(true);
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
		expect(await reject(db, id, 'otro')).toBe(false);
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

	test('repetir la respuesta desde casa conserva la que se dio en el lugar', async () => {
		const id = await published();
		const onSite = async () => (await getPublic(db, id))?.onSiteConfirmations;
		await addSignal(db, id, 'a', 'sigue', true);
		await addSignal(db, id, 'a', 'sigue', false);
		expect(await onSite()).toBe(1);
		await addSignal(db, id, 'a', 'arreglado', false);
		await addSignal(db, id, 'a', 'sigue', false);
		expect(await onSite()).toBe(0);
	});

	test('al reabrir, las respuestas del arreglo anterior ya no cuentan', async () => {
		const id = await published();
		const signals = async () => (await getForReview(db, id))?.fixed_signals;
		for (const voter of ['a', 'b']) await addSignal(db, id, voter, 'arreglado');
		expect(await signals()).toBe(2);
		await db.prepare('update signals set created_at = created_at - 100').run();
		await transition(db, id, 'arreglar');
		await transition(db, id, 'reabrir');
		expect(await signals()).toBe(0);
		await addSignal(db, id, 'c', 'arreglado');
		expect(await signals()).toBe(1);
	});
});

describe('verificación', () => {
	test('la etiqueta sube solo con dos personas y prefiere a los vecinos', async () => {
		const id = await published();
		const label = async () => (await getPublic(db, id))?.verification;
		expect(await label()).toBe('revisado');
		await addSignal(db, id, 'a', 'sigue', true);
		expect(await label()).toBe('revisado');
		await db
			.prepare(`update reports set source_name = 'Medio', source_url = 'https://a.ec' where id = ?`)
			.bind(id)
			.run();
		expect(await label()).toBe('prensa');
		await addSignal(db, id, 'b', 'sigue');
		expect(await getPublic(db, id)).toMatchObject({
			verification: 'vecinos',
			confirmations: 2,
			onSiteConfirmations: 1
		});
	});

	test.each([
		['cerca y precisa', 0.001, 20, true],
		['a más de 150 metros', 0.0014, 20, false],
		['imprecisa', 0, 101, false]
	])('ubicación %s', (_, offset, accuracy, expected) => {
		const fix = { lat: report.lat + offset, lng: report.lng, accuracy };
		expect(isOnSite(fix, report)).toBe(expected);
	});

	test('el panel pone primero los pendientes con más señales', async () => {
		const { id: plain } = await createReport(db, report, null);
		const { id: strong } = await createReport(db, { ...report, isOnSite: true }, 'pendientes/a');
		await published({ lat: report.lat + 0.0003 });
		const list = await listForReview(db, ['pendiente']);
		expect(list.map(({ id }) => id)).toEqual([strong, plain]);
		expect(list[0]).toMatchObject({ on_site: 1, nearby: 1 });
	});

	test('el panel y la ficha miden la cercanía igual', async () => {
		await published();
		// 79 metros en diagonal: cabe en un cuadrado de 60, pero no en el círculo.
		const far = { lat: report.lat + 0.0005, lng: report.lng + 0.0005 };
		const { id } = await createReport(db, { ...report, ...far }, null);
		expect((await getForReview(db, id))?.nearby).toBe(0);
		expect(await findNearby(db, 'bache', far.lat, far.lng)).toEqual([]);
	});

	test('con más de 200 publicados, el panel muestra los últimos', async () => {
		await insertMany(205);
		const list = await listForReview(db, ['publicado']);
		expect(list).toHaveLength(200);
		expect(list[0].place).toBe('lugar 205');
	});
});

describe('seguimiento', () => {
	test('muestra cada paso y el motivo, y no acepta otro código', async () => {
		const { id, code } = await createReport(db, report, null);
		expect(await getTracking(db, code)).toMatchObject({ id, status: 'pendiente' });
		expect(await getTracking(db, crypto.randomUUID())).toBeNull();
		await reject(db, id, 'repetido');
		expect(await getTracking(db, code)).toMatchObject({ status: 'rechazado', reason: 'repetido' });
	});

	test('el código no queda en la base ni sale en los datos públicos', async () => {
		const { id, code } = await createReport(db, report, null);
		await publish(db, id, report, null);
		const row = await db.prepare('select * from reports where id = ?').bind(id).first();
		expect(JSON.stringify(row)).not.toContain(code);
		expect(await getTracking(db, String(row!.tracking_hash))).toBeNull();
		const output = toCsv(await listPublic(db)) + JSON.stringify(await listPublic(db));
		expect(output).not.toContain(String(row!.tracking_hash));
	});
});

describe('historial y foto del arreglo', () => {
	const kinds = async (id: number) =>
		(await getHistory(db, (await getPublic(db, id))!)).map(({ kind }) => kind);
	const send = async (id: number, key = 'pendientes/f.jpg') => {
		expect(await addFixPhoto(db, id, key, true)).toBe(true);
		return (await listFixPhotos(db))[0].id;
	};
	/** Lleva todo lo ocurrido hasta ahora al pasado, para probar el orden sin esperar. */
	const age = (seconds: number) =>
		db.batch([
			db.prepare(
				`update reports set created_at = created_at - ${seconds}, published_at = published_at - ${seconds},
				 last_seen_at = last_seen_at - ${seconds}, fixed_at = fixed_at - ${seconds}`
			),
			db.prepare(`update fix_photos set created_at = created_at - ${seconds}`),
			db.prepare(
				`update reopenings set fixed_at = fixed_at - ${seconds}, reopened_at = reopened_at - ${seconds}`
			)
		]);

	test('una foto pendiente no es pública y no cambia el daño', async () => {
		const id = await published();
		const photo = await send(id);
		expect(await publicFixPhotoKey(db, photo)).toBeNull();
		expect(await kinds(id)).toEqual(['reportado', 'publicado']);
		expect((await getPublic(db, id))?.state).toBe('abierto');
		expect(await countPendingFixPhotos(db)).toBe(1);
	});

	test('solo se aceptan fotos de daños públicos, y hasta cinco por revisar', async () => {
		const { id: pending } = await createReport(db, report, null);
		expect(await addFixPhoto(db, pending, 'pendientes/f.jpg', false)).toBe(false);
		const id = await published();
		for (let i = 0; i < 5; i++) await send(id, `pendientes/${i}.jpg`);
		expect(await addFixPhoto(db, id, 'pendientes/6.jpg', false)).toBe(false);
	});

	test('publicarla marca el arreglo con la fecha en que llegó', async () => {
		const id = await published();
		const photo = await send(id);
		await age(3 * 86400);
		expect(await getFixPhoto(db, photo)).toMatchObject({ marksFixed: 1, seenLater: 0 });
		expect(await publishFixPhoto(db, photo, 'publicas/f.jpg')).toBe(true);
		expect(await publishFixPhoto(db, photo, 'publicas/otra.jpg')).toBe(false);
		expect(await publicFixPhotoKey(db, photo)).toBe('publicas/f.jpg');
		const { createdAt } = (await getFixPhoto(db, photo))!;
		expect(await getPublic(db, id)).toMatchObject({ state: 'arreglado', fixedAt: createdAt });
		expect(await kinds(id)).toEqual(['reportado', 'publicado', 'arreglado', 'foto']);

		await transition(db, id, 'reabrir');
		expect(await publicFixPhotoKey(db, photo), 'sigue en el historial').toBe('publicas/f.jpg');
		expect(await deleteFixPhoto(db, photo)).toBe('publicas/f.jpg');
		expect(await publicFixPhotoKey(db, photo)).toBeNull();
	});

	test('reabrir conserva el arreglo anterior, y una foto vieja no cierra el daño', async () => {
		const id = await published();
		await transition(db, id, 'arreglar');
		await age(100);
		const old = await send(id);
		await age(100);
		await transition(db, id, 'reabrir');
		await age(100);
		expect(await kinds(id)).toEqual(['reportado', 'publicado', 'arreglado', 'reabierto']);

		expect(await getFixPhoto(db, old)).toMatchObject({ marksFixed: 0, seenLater: 1 });
		await publishFixPhoto(db, old, 'publicas/vieja.jpg');
		expect((await getPublic(db, id))?.state).toBe('abierto');

		await transition(db, id, 'arreglar');
		expect(await kinds(id)).toEqual([
			'reportado',
			'publicado',
			'arreglado',
			'foto',
			'reabierto',
			'arreglado'
		]);
	});

	test('ocultar el reporte también oculta la foto y no deja publicar otra', async () => {
		const id = await published();
		const photo = await send(id);
		await publishFixPhoto(db, photo, 'publicas/f.jpg');
		const second = await send(id);
		await transition(db, id, 'reabrir');
		await transition(db, id, 'ocultar');
		expect(await publicFixPhotoKey(db, photo)).toBeNull();
		expect(await publishFixPhoto(db, second, 'publicas/g.jpg')).toBe(false);
	});

	test('las confirmaciones salen juntas y la prensa cita su nota', async () => {
		const id = await published();
		await addSignal(db, id, 'a', 'sigue');
		await addSignal(db, id, 'b', 'sigue');
		await db
			.prepare(`update reports set source_name = 'Medio', source_url = 'https://a.ec' where id = ?`)
			.bind(id)
			.run();
		expect(await getHistory(db, (await getPublic(db, id))!)).toMatchObject([
			{ kind: 'reportado', source: { name: 'Medio' } },
			{ kind: 'confirmado', count: 2 }
		]);
	});
});

test('quien tiene el enlace borra su reporte, con todas sus fotos', async () => {
	const { id, code } = await createReport(db, report, 'pendientes/a.jpg');
	const other = await published();
	await publish(db, id, report, 'publicas/a.jpg');
	await addSignal(db, id, 'v', 'sigue');
	await addFixPhoto(db, id, 'pendientes/f.jpg', false);

	expect((await photosByTracking(db, code)).sort()).toEqual(['pendientes/f.jpg', 'publicas/a.jpg']);
	expect(await photosByTracking(db, crypto.randomUUID())).toEqual([]);
	expect(await eraseByTracking(db, crypto.randomUUID())).toBeNull();
	expect((await eraseByTracking(db, code))?.sort()).toEqual(['pendientes/f.jpg', 'publicas/a.jpg']);
	expect(await eraseByTracking(db, code)).toBeNull();
	expect(await getPublic(db, id)).toBeNull();
	expect(await getPublic(db, other)).not.toBeNull();
	for (const table of ['signals', 'fix_photos']) {
		expect(await db.prepare(`select count(*) as n from ${table}`).first('n'), table).toBe(0);
	}
});

describe('estado del sitio', () => {
	test('cuenta visitas y velocidad por día, sin guardar nada más', async () => {
		for (const value of [1000, 2500, 3000, 9000]) {
			await recordMeasure(db, { route: '/', name: 'lcp', value });
		}
		await recordMeasure(db, { route: '/', name: 'visita' });
		await recordMeasure(db, { route: '/', name: 'visita' });
		const status = await getStatus(db);
		expect(status.visits).toEqual([{ page: 'Mapa', total: 2 }]);
		expect(status.vitals[0]).toEqual({ vital: 'lcp', samples: 4, good: 50 });
	});

	test('agrupa fallas, y solo las del servidor activan la alerta', async () => {
		await recordError(db, 'navegador', '/', 'Falla');
		expect(await countRecentFailures(db)).toBe(0);
		await recordError(db, 'servidor', '/', 'Falla');
		await recordError(db, 'servidor', '/', 'Falla');
		expect(await countRecentFailures(db)).toBe(1);
		expect((await getStatus(db)).errors.map(({ count }) => count)).toEqual([2, 1]);
	});

	test('los errores inventados no llenan la base ni tapan los del servidor', async () => {
		await db.batch(
			Array.from({ length: 200 }, (_, i) =>
				db
					.prepare(
						`insert into errors (fingerprint, origin, route, message) values (?, 'navegador', '/', 'x')`
					)
					.bind(String(i))
			)
		);
		await recordError(db, 'navegador', '/', 'Uno más');
		await recordError(db, 'servidor', '/', 'Real');
		expect(await db.prepare('select count(*) as n from errors').first('n')).toBe(201);
	});
});

test('busca todas las palabras sin importar tildes', () => {
	const item = { kind: 'bache', place: 'Av. Simón Bolívar', description: 'Junto a Ñuca' } as const;
	for (const text of ['simon bolivar', 'BOLÍVAR bache', 'ñuca', '  simón ']) {
		expect(matches(item, text.trim()), text).toBe(true);
	}
	expect(matches(item, 'bolivar occidental')).toBe(false);
});

test('el panorama cuenta todo y da el tiempo de arreglo solo con cinco', async () => {
	const ids = await Promise.all(Array.from({ length: 6 }, () => published()));
	await published({ kind: 'fuga_agua' });
	for (const [index, id] of ids.slice(0, 5).entries()) {
		if (index === 4) expect(summarize(await listPublic(db)).typicalDays).toBeNull();
		await transition(db, id, 'arreglar');
		await db
			.prepare('update reports set created_at = fixed_at - ? where id = ?')
			.bind([1, 2, 10, 40, 90][index] * 86400, id)
			.run();
	}
	const summary = summarize(await listPublic(db));
	expect(summary).toMatchObject({
		total: 7,
		typicalDays: 10,
		states: { abierto: 2, sin_confirmar: 0, arreglado: 5 },
		verifications: { vecinos: 0, prensa: 0, revisado: 7 }
	});
	expect(summary.kinds.map(({ kind, total }) => [kind, total])).toEqual([
		['bache', 6],
		['fuga_agua', 1]
	]);
	expect(summary.oldest).toHaveLength(2);
});

test('las descargas y el panorama incluyen todos los reportes', async () => {
	await insertMany(5001);
	const reports = await listPublic(db);
	expect(reports).toHaveLength(5001);
	expect(summarize(reports).oldest[0].place).toBe('lugar 1');
	expect(await listPublic(db, { search: 'lugar 1' })).not.toHaveLength(0);
}, 30_000);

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

	test('un salto de línea cuenta como un carácter, igual que en la pantalla', () => {
		const lines = Array(10).fill('x'.repeat(49));
		expect(form({ descripcion: `${lines.join('\r\n')}y` }).report?.description).toBe(
			`${lines.join('\n')}y`
		);
		expect(form({ descripcion: `${lines.join('\r\n')}yy` }).errors).toHaveProperty('description');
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

	test('en IPv6 cuenta la red, porque una conexión puede cambiar de dirección', async () => {
		const attempt = (address: string) => allow(db, 'x', address, 2, 60, 600);
		expect(await attempt('2001:db8:1:2::1')).toBe(true);
		expect(await attempt('2001:DB8:1:2:aaaa:bbbb:cccc:dddd')).toBe(true);
		expect(await attempt('2001:0db8:0001:0002::ffff')).toBe(false);
		expect(await attempt('2001:db8:1:3::1')).toBe(true);
		expect(network('::ffff:1.2.3.4')).toBe('1.2.3.4');
		expect(network('::1')).toBe('0:0:0:0');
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
	expect(header.split(',')).toHaveLength(17);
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

	const news = new URL('../../../db/novedades-prensa.sql', import.meta.url);
	const text = readFileSync(news, 'utf8');
	const expected = text.match(/^\t\('/gm)!.length;
	const { meta } = await db.prepare(text).run();
	const fixed = (await listPublic(db)).filter(({ fixSource }) => fixSource);
	expect(fixed, 'cada novedad debe encontrar su reporte').toHaveLength(expected);
	expect(meta.changes).toBeGreaterThanOrEqual(expected);
	for (const report of fixed) {
		expect(report.state, report.place).toBe('arreglado');
		expect(report.fixedAt, report.place).toBeGreaterThanOrEqual(report.createdAt);
	}

	const [reopened] = fixed;
	await transition(db, reopened.id, 'reabrir');
	await db.prepare(text).run();
	expect((await getPublic(db, reopened.id))?.state, 'un arreglo que no duró').not.toBe('arreglado');
});
