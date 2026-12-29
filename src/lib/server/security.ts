const encoder = new TextEncoder();
const hex = (buffer: ArrayBuffer) =>
	[...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export async function sign(secret: string, message: string) {
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

/** Compara sin revelar por tiempo cuántos caracteres coinciden. */
export async function safeEqual(a: string, b: string) {
	const key = crypto.randomUUID();
	const [x, y] = await Promise.all([sign(key, a), sign(key, b)]);
	let difference = 0;
	for (let i = 0; i < x.length; i++) difference |= x.charCodeAt(i) ^ y.charCodeAt(i);
	return difference === 0;
}

/** Secreto propio de esta instalación. Se crea solo la primera vez. */
export async function getSecret(db: D1Database) {
	await db
		.prepare(`insert or ignore into settings (key, value) values ('secret', ?)`)
		.bind(hex(crypto.getRandomValues(new Uint8Array(32)).buffer))
		.run();
	const secret = await db
		.prepare(`select value from settings where key = 'secret'`)
		.first<string>('value');
	if (!secret) throw new Error('No se pudo crear el secreto de la instalación.');
	return secret;
}

/** En IPv6 una sola conexión recibe millones de direcciones: se cuenta su red /64. */
export function network(address: string) {
	if (!address.includes(':')) return address;
	const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
	if (mapped) return mapped[1];
	const [head, tail] = address.split('::');
	const left = head ? head.split(':') : [];
	const right = tail ? tail.split(':') : [];
	const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
	return [...left, ...Array<string>(zeros).fill('0'), ...right]
		.slice(0, 4)
		.map((group) => Number.parseInt(group, 16).toString(16))
		.join(':');
}

/** Cuenta un intento y dice si todavía está permitido. La IP se guarda solo como código temporal. */
export async function allow(
	db: D1Database,
	action: string,
	address: string,
	limit: number,
	windowSeconds: number,
	now = Math.floor(Date.now() / 1000)
) {
	const window = Math.floor(now / windowSeconds);
	const key = await sign(await getSecret(db), `${action}:${window}:${network(address)}`);
	const [, counted] = await db.batch<{ count: number }>([
		db.prepare('delete from attempts where expires_at < ?').bind(now),
		db
			.prepare(
				`insert into attempts (key, count, expires_at) values (?, 1, ?)
				 on conflict (key) do update set count = count + 1 returning count`
			)
			.bind(key, (window + 1) * windowSeconds)
	]);
	return counted.results[0].count <= limit;
}

/** Tope de todo el sitio: guardar fotos es lo único que puede generar un cobro. */
export const allowPhotoToday = (db: D1Database) => allow(db, 'fotos-del-dia', 'sitio', 300, 86400);

export const SESSION_SECONDS = 12 * 3600;

const sessionSignature = async (db: D1Database, password: string, expires: string) =>
	sign(await getSecret(db), `sesion:${expires}:${password}`);

export async function createSession(db: D1Database, password: string, now = Date.now()) {
	const expires = String(now + SESSION_SECONDS * 1000);
	return `${expires}.${await sessionSignature(db, password, expires)}`;
}

export async function isValidSession(
	db: D1Database,
	password: string | undefined,
	token: string | undefined,
	now = Date.now()
) {
	if (!password || !token) return false;
	const [expires, signature] = token.split('.');
	if (!signature || !(Number(expires) > now)) return false;
	return safeEqual(signature, await sessionSignature(db, password, expires));
}
