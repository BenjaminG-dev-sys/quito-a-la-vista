import { readdir, readFile } from 'node:fs/promises';
import postgres from 'postgres';

const directory = new URL('../db/migrations/', import.meta.url);
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Falta DATABASE_URL.');

const sql = postgres(url, { max: 1, connect_timeout: 10, onnotice: () => {} });

try {
	const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
	await sql.begin(async (tx) => {
		// Evita que dos procesos migren a la vez.
		await tx`select pg_advisory_xact_lock(20261222)`;
		await tx`create table if not exists schema_migrations (
			name text primary key,
			applied_at timestamptz not null default now()
		)`;
		const applied = new Set((await tx`select name from schema_migrations`).map((row) => row.name));
		for (const name of files.filter((file) => !applied.has(file))) {
			await tx.unsafe(await readFile(new URL(name, directory), 'utf8'));
			await tx`insert into schema_migrations (name) values (${name})`;
			console.log(`Aplicada: ${name}`);
		}
	});
	console.log('Base de datos al día.');
} finally {
	await sql.end();
}
