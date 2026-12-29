import { isInQuito } from '#lib/geo/quito.ts';
import { METERS_PER_DEGREE, metersBetween } from '#lib/geo/distance.ts';
import {
	daysOpen,
	isKind,
	KINDS,
	matches,
	type Kind,
	type PublicReport,
	type RejectReason,
	type State,
	type Verification
} from '#lib/reports.ts';
import { readText } from './form.ts';
import { getSecret, sign } from './security.ts';

export type Status = 'pendiente' | 'publicado' | 'arreglado' | 'rechazado' | 'oculto';

interface PublicRow {
	id: number;
	kind: Kind;
	state: PublicReport['state'];
	lat: number;
	lng: number;
	place: string;
	description: string;
	photo_key: string | null;
	source_name: string | null;
	source_url: string | null;
	is_approximate: number;
	created_at: number;
	last_seen_at: number;
	fixed_at: number | null;
	fix_source_name: string | null;
	fix_source_url: string | null;
	confirmations: number;
	on_site_confirmations: number;
}

export interface AdminReport {
	id: number;
	kind: Kind;
	status: Status;
	lat: number;
	lng: number;
	place: string;
	description: string;
	photo_key: string | null;
	created_at: number;
	fixed_signals: number;
	on_site: number;
	nearby: number;
}

const NEARBY_METERS = 60;
/** Con menos personas, una sola podría dar un daño por confirmado. */
const MIN_CONFIRMATIONS = 2;

const toPublic = (row: PublicRow): PublicReport => ({
	id: row.id,
	kind: row.kind,
	state: row.state,
	lat: row.lat,
	lng: row.lng,
	place: row.place,
	description: row.description,
	hasPhoto: row.photo_key !== null,
	createdAt: row.created_at,
	lastSeenAt: row.last_seen_at,
	fixedAt: row.fixed_at,
	confirmations: row.confirmations,
	onSiteConfirmations: row.on_site_confirmations,
	verification:
		row.confirmations >= MIN_CONFIRMATIONS ? 'vecinos' : row.source_name ? 'prensa' : 'revisado',
	source: row.source_name && row.source_url ? { name: row.source_name, url: row.source_url } : null,
	fixSource:
		row.fix_source_name && row.fix_source_url
			? { name: row.fix_source_name, url: row.fix_source_url }
			: null,
	isApproximate: row.is_approximate === 1
});

export type StateFilter = 'abiertos' | 'arreglados' | 'todos';

export async function listPublic(
	db: D1Database,
	filter: { kind?: Kind | null; state?: StateFilter; search?: string } = {}
) {
	const { results } = await db
		.prepare(
			`select * from public_reports
			 where (?1 is null or kind = ?1)
			   and (?2 = 'todos' or (state = 'arreglado') = (?2 = 'arreglados'))
			 order by created_at desc, id desc`
		)
		.bind(filter.kind ?? null, filter.state ?? 'todos')
		.all<PublicRow>();
	const reports = results.map(toPublic);
	const { search } = filter;
	return search ? reports.filter((report) => matches(report, search)) : reports;
}

export async function getPublic(db: D1Database, id: number) {
	const row = await db
		.prepare('select * from public_reports where id = ?')
		.bind(id)
		.first<PublicRow>();
	return row && toPublic(row);
}

export const publicPhotoKey = (db: D1Database, id: number) =>
	db
		.prepare('select photo_key from public_reports where id = ?')
		.bind(id)
		.first<string>('photo_key');

/** Daños abiertos del mismo tipo a pocos metros, para no repetir reportes. */
export async function findNearby(
	db: D1Database,
	kind: Kind,
	lat: number,
	lng: number,
	meters = NEARBY_METERS
) {
	const delta = meters / METERS_PER_DEGREE;
	const { results } = await db
		.prepare(
			`select * from public_reports
			 where kind = ?1 and state <> 'arreglado'
			   and lat between ?2 - ?4 and ?2 + ?4 and lng between ?3 - ?4 and ?3 + ?4`
		)
		.bind(kind, lat, lng, delta)
		.all<PublicRow>();
	return results
		.map((row) => ({
			report: toPublic(row),
			meters: metersBetween(row, { lat, lng })
		}))
		.filter((item) => item.meters <= meters)
		.sort((a, b) => a.meters - b.meters)
		.slice(0, 3);
}

export interface NewReport {
	kind: Kind;
	lat: number;
	lng: number;
	place: string;
	description: string;
	isOnSite: boolean;
}

export function parseReport(form: FormData) {
	const text = (name: string) => readText(form, name);
	const values = {
		kind: text('tipo'),
		lat: text('lat'),
		lng: text('lng'),
		place: text('lugar'),
		description: text('descripcion')
	};
	const errors: Partial<Record<keyof typeof values, string>> = {};
	const lat = Number(values.lat);
	const lng = Number(values.lng);

	if (!isKind(values.kind)) errors.kind = 'Elige el tipo de daño.';
	if (!values.lat || !values.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) {
		errors.lat = 'Marca el lugar en el mapa.';
	} else if (!isInQuito(lat, lng)) {
		errors.lat = 'Ese punto está fuera de Quito. Mueve el mapa hasta el daño.';
	}
	if (values.place.length > 120) errors.place = 'Usa máximo 120 caracteres.';
	if (values.description.length > 500) errors.description = 'Usa máximo 500 caracteres.';

	if (Object.keys(errors).length) return { values, errors };
	const report: NewReport = {
		kind: values.kind as Kind,
		// Cinco decimales equivalen a un metro.
		lat: Number(lat.toFixed(5)),
		lng: Number(lng.toFixed(5)),
		place: values.place,
		description: values.description,
		isOnSite: form.get('en_lugar') === 'si'
	};
	return { values, report };
}

const trackingHash = async (db: D1Database, code: string) =>
	sign(await getSecret(db), `seguimiento:${code}`);

/** Devuelve el código del enlace de seguimiento. La base guarda solo su versión irreversible. */
export async function createReport(db: D1Database, report: NewReport, photoKey: string | null) {
	const code = crypto.randomUUID();
	const id = await db
		.prepare(
			`insert into reports (kind, lat, lng, place, description, photo_key, on_site, tracking_hash)
			 values (?, ?, ?, ?, ?, ?, ?, ?) returning id`
		)
		.bind(
			report.kind,
			report.lat,
			report.lng,
			report.place,
			report.description,
			photoKey,
			Number(report.isOnSite),
			await trackingHash(db, code)
		)
		.first<number>('id');
	return { id: id!, code };
}

export async function getTracking(db: D1Database, code: string) {
	return db
		.prepare(
			`select id, kind, status, place, created_at as createdAt, reject_reason as reason
			 from reports where tracking_hash = ?`
		)
		.bind(await trackingHash(db, code))
		.first<{
			id: number;
			kind: Kind;
			status: Status;
			place: string;
			createdAt: number;
			reason: RejectReason | null;
		}>();
}

const PHOTOS_BY_TRACKING = `select photo_key from reports
	where tracking_hash = ?1 and photo_key is not null
	union all
	select fix_photos.photo_key from fix_photos
	join reports on reports.id = report_id where tracking_hash = ?1`;

export async function photosByTracking(db: D1Database, code: string) {
	const { results } = await db
		.prepare(PHOTOS_BY_TRACKING)
		.bind(await trackingHash(db, code))
		.all<{ photo_key: string }>();
	return results.map((row) => row.photo_key);
}

/**
 * Borra el reporte de quien tiene su enlace, con sus respuestas e historial.
 * Devuelve las fotos que también hay que eliminar, o null si el enlace no existe.
 */
export async function eraseByTracking(db: D1Database, code: string) {
	const hash = await trackingHash(db, code);
	const [photos, erased] = await db.batch<{ photo_key: string }>([
		db.prepare(PHOTOS_BY_TRACKING).bind(hash),
		db.prepare('delete from reports where tracking_hash = ?').bind(hash)
	]);
	return erased.meta.changes ? photos.results.map((row) => row.photo_key) : null;
}

export async function addSignal(
	db: D1Database,
	id: number,
	voter: string,
	kind: 'sigue' | 'arreglado',
	isOnSite = false
) {
	const result = await db
		.prepare(
			`insert into signals (report_id, voter, kind, on_site)
			 select id, ?2, ?3, ?4 from public_reports where id = ?1 and state <> 'arreglado'
			 on conflict (report_id, voter) do update set
				kind = excluded.kind,
				-- Repetir la misma respuesta desde casa no borra que antes se dio en el lugar.
				on_site = iif(
					signals.kind = excluded.kind, max(signals.on_site, excluded.on_site), excluded.on_site
				),
				created_at = unixepoch()`
		)
		.bind(id, voter, kind, Number(isOnSite))
		.run();
	if (!result.meta.changes) return false;
	if (kind === 'sigue') {
		await db.prepare('update reports set last_seen_at = unixepoch() where id = ?').bind(id).run();
	}
	return true;
}

export const getSignal = (db: D1Database, id: number, voter: string) =>
	db
		.prepare('select kind from signals where report_id = ? and voter = ?')
		.bind(id, voter)
		.first<'sigue' | 'arreglado'>('kind');

// La distancia es la misma de findNearby; el medio metro iguala su redondeo.
const ADMIN_COLUMNS = `id, kind, status, lat, lng, place, description, photo_key, created_at, on_site,
	(
		select count(*) from signals
		where report_id = reports.id and signals.kind = 'arreglado' and signals.created_at >= coalesce(
			(select max(reopened_at) from reopenings where report_id = reports.id), 0
		)
	) as fixed_signals,
	(
		select count(*) from reports as other
		where other.kind = reports.kind and other.status = 'publicado' and other.id <> reports.id
			and (other.lat - reports.lat) * (other.lat - reports.lat)
				+ (other.lng - reports.lng) * (other.lng - reports.lng)
				<= ${((NEARBY_METERS + 0.5) / METERS_PER_DEGREE) ** 2}
	) as nearby`;

export async function listForReview(db: D1Database, statuses: Status[]) {
	const { results } = await db
		.prepare(
			`select ${ADMIN_COLUMNS} from reports
			 where status in (select value from json_each(?))
			 order by fixed_signals desc,
				(photo_key is not null) + on_site + (nearby > 0) desc,
				-- Lo pendiente se atiende por orden de llegada; de lo ya revisado importa lo último.
				iif(status = 'pendiente', created_at, -created_at)
			 limit 200`
		)
		.bind(JSON.stringify(statuses))
		.all<AdminReport>();
	return results;
}

export const getForReview = (db: D1Database, id: number) =>
	db.prepare(`select ${ADMIN_COLUMNS} from reports where id = ?`).bind(id).first<AdminReport>();

/** Publica solo si sigue pendiente. Devuelve false si otra acción se adelantó. */
export async function publish(
	db: D1Database,
	id: number,
	edit: Pick<NewReport, 'kind' | 'place' | 'description'>,
	photoKey: string | null
) {
	const { meta } = await db
		.prepare(
			`update reports set status = 'publicado', kind = ?, place = ?, description = ?,
			 photo_key = ?, published_at = unixepoch()
			 where id = ? and status = 'pendiente'`
		)
		.bind(edit.kind, edit.place, edit.description, photoKey, id)
		.run();
	return meta.changes === 1;
}

/** Al rechazar se borra lo que escribió la persona; queda solo el registro de la decisión. */
export async function reject(db: D1Database, id: number, reason: RejectReason) {
	const { meta } = await db
		.prepare(
			`update reports set status = 'rechazado', place = '', description = '', photo_key = null,
			 reject_reason = ?
			 where id = ? and status = 'pendiente'`
		)
		.bind(reason, id)
		.run();
	return meta.changes === 1;
}

const TRANSITIONS = {
	arreglar: { from: 'publicado', set: "status = 'arreglado', fixed_at = unixepoch()" },
	reabrir: {
		from: 'arreglado',
		set: "status = 'publicado', fixed_at = null, last_seen_at = unixepoch(), fix_source_url = null, fix_source_name = null"
	},
	ocultar: { from: 'publicado', set: "status = 'oculto'" },
	mostrar: { from: 'oculto', set: "status = 'publicado'" }
} as const;

export type Transition = keyof typeof TRANSITIONS;
export const isTransition = (value: unknown): value is Transition =>
	typeof value === 'string' && Object.hasOwn(TRANSITIONS, value);

export async function transition(db: D1Database, id: number, action: Transition) {
	const { from, set } = TRANSITIONS[action];
	const change = db.prepare(`update reports set ${set} where id = ? and status = ?`).bind(id, from);
	if (action !== 'reabrir') return (await change.run()).meta.changes === 1;

	// El arreglo que no duró queda en el historial.
	const [, result] = await db.batch([
		db
			.prepare(
				`insert into reopenings (report_id, fixed_at, fix_source_name, fix_source_url)
				 select id, fixed_at, fix_source_name, fix_source_url from reports
				 where id = ? and status = 'arreglado'`
			)
			.bind(id),
		change
	]);
	return result.meta.changes === 1;
}

const count = <T extends string>(keys: T[], values: T[]) =>
	Object.fromEntries(
		keys.map((key) => [key, values.filter((value) => value === key).length])
	) as Record<T, number>;

const states = (reports: PublicReport[]) =>
	count<State>(
		['abierto', 'sin_confirmar', 'arreglado'],
		reports.map(({ state }) => state)
	);

const MIN_REPAIRS = 5;

export function summarize(reports: PublicReport[]) {
	const repairs = reports
		.filter(({ state }) => state === 'arreglado')
		.map((report) => daysOpen(report))
		.sort((a, b) => a - b);
	return {
		total: reports.length,
		states: states(reports),
		kinds: (Object.keys(KINDS) as Kind[])
			.map((kind) => {
				const own = reports.filter((report) => report.kind === kind);
				return { kind, total: own.length, states: states(own) };
			})
			.filter(({ total }) => total)
			.sort((a, b) => b.total - a.total),
		verifications: count<Verification>(
			['vecinos', 'prensa', 'revisado'],
			reports.map(({ verification }) => verification)
		),
		oldest: reports
			.filter(({ state }) => state !== 'arreglado')
			.sort((a, b) => a.createdAt - b.createdAt)
			.slice(0, 5),
		/** Días en que se resolvió la mitad. Con pocos casos no dice nada. */
		typicalDays: repairs.length >= MIN_REPAIRS ? repairs[Math.ceil(repairs.length / 2) - 1] : null
	};
}
