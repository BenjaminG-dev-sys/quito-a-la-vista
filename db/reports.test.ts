import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';

const directory = new URL('./migrations/', import.meta.url);
let db: PGlite;

beforeAll(async () => {
	db = new PGlite({ extensions: { postgis } });
	for (const name of readdirSync(directory).sort()) {
		await db.exec(readFileSync(new URL(name, directory), 'utf8'));
	}
}, 60_000);

beforeEach(() => db.exec('delete from reports'));
afterAll(() => db.close());

const insert = (values: {
	status?: string;
	kind?: string;
	description?: string;
	dated?: boolean;
}) =>
	db.query(
		`insert into reports (kind, status, location, description, published_at, fixed_at)
		 values ($1, $2, 'point(-78.5123 -0.2201)', $3, $4, $4)`,
		[
			values.kind ?? 'bache',
			values.status ?? 'pendiente',
			values.description ?? '',
			values.dated === false ? null : '2026-12-22T12:00:00Z'
		]
	);

test('solo salen al público los reportes aprobados', async () => {
	const all = ['pendiente', 'publicado', 'sin_confirmar', 'arreglado', 'rechazado', 'oculto'];
	for (const status of all) await insert({ status });
	const { rows } = await db.query<{ status: string }>(
		'select status from public_reports order by id'
	);
	expect(rows.map((row) => row.status)).toEqual(['publicado', 'sin_confirmar', 'arreglado']);
});

test('un reporte nuevo queda pendiente', async () => {
	await db.exec(`insert into reports (kind, location) values ('fuga_agua', 'point(-78.5 -0.2)')`);
	const { rows } = await db.query('select status from reports');
	expect(rows).toEqual([{ status: 'pendiente' }]);
});

test('rechaza datos que rompen las reglas', async () => {
	await expect(insert({ kind: 'otro' })).rejects.toThrow('reports_kind_check');
	await expect(insert({ status: 'borrador' })).rejects.toThrow('reports_status_check');
	await expect(insert({ description: 'a'.repeat(501) })).rejects.toThrow(
		'reports_description_check'
	);
	await expect(insert({ status: 'publicado', dated: false })).rejects.toThrow('visible_has_date');
	await expect(db.exec(`insert into reports (kind) values ('bache')`)).rejects.toThrow('location');
});

test('PostGIS mide distancias en metros', async () => {
	await insert({ status: 'publicado' });
	const near = (meters: number) =>
		db.query(
			`select id from public_reports
			 where st_dwithin(location, 'point(-78.5123 -0.2210)'::geography, $1)`,
			[meters]
		);
	expect((await near(120)).rows).toHaveLength(1);
	expect((await near(50)).rows).toHaveLength(0);
});
