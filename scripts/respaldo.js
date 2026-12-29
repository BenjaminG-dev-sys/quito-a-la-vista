// Copia la base y las fotos públicas fuera del repositorio, y comprueba que la copia se puede restaurar.
// Uso: node scripts/respaldo.js [--env pruebas]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const isStaging = process.argv.includes('pruebas');
const environment = isStaging ? ['--env', 'pruebas'] : [];
const bucket = `quito-a-la-vista-fotos${isStaging ? '-pruebas' : ''}`;
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const folder = resolve(
	process.env.CARPETA_RESPALDOS ?? '../respaldos',
	`${isStaging ? 'pruebas' : 'quito'}-${stamp}`
);
const TABLES = ['reports', 'signals', 'fix_photos', 'reopenings', 'd1_migrations'];

/** @param {string[]} args */
const wrangler = (...args) =>
	execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
		encoding: 'utf8',
		maxBuffer: 256 * 1024 * 1024,
		stdio: ['ignore', 'pipe', 'inherit'],
		env: { ...process.env, CI: 'true' }
	});

/** @param {string} sql @param {string[]} where @returns {Record<string, unknown>[]} */
const query = (sql, ...where) =>
	JSON.parse(wrangler('d1', 'execute', 'DB', ...where, '--json', '--command', sql))[0].results;

const remote = [...environment, '--remote'];
const existing = new Set(
	query(`select name from sqlite_master where type = 'table'`, ...remote).map(({ name }) => name)
);
if (!existing.has('reports')) {
	console.log('La base todavía está vacía: no hay nada que respaldar.');
	process.exit();
}

const tables = TABLES.filter((name) => existing.has(name));
const countSql = `select ${tables.map((name) => `(select count(*) from ${name}) as ${name}`).join(', ')}`;

mkdirSync(join(folder, 'fotos'), { recursive: true });
const file = join(folder, 'base.sql');
const before = query(countSql, ...remote)[0];
wrangler('d1', 'export', 'DB', ...remote, '--output', file);

// Una copia que no se ha restaurado no es un respaldo.
const trial = resolve('.wrangler', `restauracion-${stamp}`);
const local = [...environment, '--local', '--persist-to', trial];
try {
	wrangler('d1', 'execute', 'DB', ...local, '--yes', '--file', file);
	const after = query(countSql, ...local)[0];
	if (JSON.stringify(before) !== JSON.stringify(after)) {
		console.error('La copia no coincide con la base.', { before, after });
		// Con process.exit no se ejecutaría finally y la copia privada quedaría en el disco.
		throw new Error(`No uses ${folder}: bórrala y vuelve a intentar.`);
	}
	// La vista pública también debe funcionar en la copia.
	query('select * from public_reports limit 1', ...local);
	console.log('Restauración comprobada:', after);
} finally {
	rmSync(trial, { recursive: true, force: true });
}

const photoSql = ['reports', 'fix_photos']
	.filter((name) => existing.has(name))
	.map((name) => `select photo_key from ${name} where photo_key like 'publicas/%'`)
	.join(' union ');
const photos = query(photoSql, ...remote).map((row) => String(row.photo_key));
for (const key of photos) {
	const target = join(folder, 'fotos', key.slice('publicas/'.length));
	wrangler('r2', 'object', 'get', `${bucket}/${key}`, '--file', target, '--remote');
}
console.log(`Respaldo en ${folder}, con ${photos.length} fotos. Es privado: no lo subas a GitHub.`);
