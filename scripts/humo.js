// Comprueba en segundos que un sitio publicado responde bien. No escribe nada en él.
// Uso: node scripts/humo.js [https://sitio]
const base = (process.argv[2] ?? 'https://quito.integroecuador.dev').replace(/\/$/, '');

/** @type {[string, number, string?][]} */
const pages = [
	['/', 200, 'Daños en las calles de Quito'],
	['/panorama', 200, 'Panorama'],
	['/reportar', 200, 'Enviar reporte'],
	['/acerca', 200, 'Cómo funciona'],
	['/privacidad', 200, 'Privacidad'],
	['/terminos', 200, 'Términos de uso'],
	['/datos/reportes.csv', 200, 'id,'],
	['/datos/reportes.geojson', 200, 'FeatureCollection'],
	['/sitemap.xml', 200, '<urlset'],
	['/robots.txt', 200, 'Disallow'],
	['/compartir.png', 200],
	['/no-existe', 404, 'No encontramos esta página'],
	['/seguimiento/no-existe', 404],
	// Lo privado debe seguir cerrado.
	['/revisar', 303],
	['/revisar/estado', 303],
	['/%72evisar', 303],
	['/revisar/1/foto', 303]
];

/** @param {string} url */
const get = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });

/** @param {string} path @param {number} status @param {string} [text] */
async function check(path, status, text) {
	const response = await get(base + path);
	const body = await response.text();
	if (response.status !== status) return `respondió ${response.status}, se esperaba ${status}`;
	if (text && !body.includes(text)) return `no contiene «${text}»`;
	if (status === 200 && !path.endsWith('.png') && !response.headers.has('x-content-type-options')) {
		return 'le faltan las cabeceras de seguridad';
	}
}

async function checkHealth() {
	const response = await get(`${base}/salud`);
	const health = await response.json();
	if (health.estado !== 'ok') return health.estado;
	if (health.fallas_ultima_hora) {
		return `${health.fallas_ultima_hora} fallas del servidor en la última hora. Mira /revisar/estado`;
	}
}

async function checkHttps() {
	const response = await get(`${base.replace('https:', 'http:')}/`);
	if (response.status < 300 || response.status > 399) return 'se puede abrir sin cifrar';
}

const checks = [
	...pages.map((page) => ({ name: page[0], run: () => check(...page) })),
	{ name: '/salud', run: checkHealth },
	...(base.startsWith('https:') ? [{ name: 'http a https', run: checkHttps }] : [])
];

/**
 * Un segundo intento evita avisar por un corte de un instante.
 * @param {{ name: string, run: () => Promise<string | undefined> }} check
 */
async function attempt({ name, run }) {
	for (let turn = 1; ; turn++) {
		let problem;
		try {
			problem = await run();
		} catch (error) {
			const cause = /** @type {any} */ (error);
			problem = `no respondió (${cause.cause?.code ?? cause.name})`;
		}
		if (!problem || turn === 2) return { name, problem };
		await new Promise((done) => setTimeout(done, 3000));
	}
}

const results = await Promise.all(checks.map(attempt));
const failed = results.filter(({ problem }) => problem);
for (const { name, problem } of failed) console.error(`FALLA ${name}: ${problem}`);
console.log(`${base}: ${results.length - failed.length} de ${results.length} comprobaciones bien.`);
if (failed.length) process.exitCode = 1;
