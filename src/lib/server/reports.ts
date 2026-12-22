import { isInQuito } from '#lib/geo/quito.ts';
import { isKind, type Kind, type PublicReport } from '#lib/reports.ts';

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
	confirmations: number;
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
}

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
	source: row.source_name && row.source_url ? { name: row.source_name, url: row.source_url } : null,
	isApproximate: row.is_approximate === 1
});

export type StateFilter = 'abiertos' | 'arreglados' | 'todos';

export async function listPublic(
	db: D1Database,
	filter: { kind?: Kind | null; state?: StateFilter } = {}
) {
	const { results } = await db
		.prepare(
			`select * from public_reports
			 where (?1 is null or kind = ?1)
			   and (?2 = 'todos' or (state = 'arreglado') = (?2 = 'arreglados'))
			 order by created_at desc, id desc limit 5000`
		)
		.bind(filter.kind ?? null, filter.state ?? 'todos')
		.all<PublicRow>();
	return results.map(toPublic);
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

const METERS_PER_DEGREE = 111_320;

/** Daños abiertos del mismo tipo a pocos metros, para no repetir reportes. */
export async function findNearby(
	db: D1Database,
	kind: Kind,
	lat: number,
	lng: number,
	meters = 60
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
	// Quito está sobre la línea ecuatorial: un grado mide casi lo mismo en ambos ejes.
	return results
		.map((row) => ({
			report: toPublic(row),
			meters: Math.round(Math.hypot(row.lat - lat, row.lng - lng) * METERS_PER_DEGREE)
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
}

export function parseReport(form: FormData) {
	const text = (name: string) => String(form.get(name) ?? '').trim();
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
		description: values.description
	};
	return { values, report };
}

export async function createReport(db: D1Database, report: NewReport, photoKey: string | null) {
	return db
		.prepare(
			`insert into reports (kind, lat, lng, place, description, photo_key)
			 values (?, ?, ?, ?, ?, ?) returning id`
		)
		.bind(report.kind, report.lat, report.lng, report.place, report.description, photoKey)
		.first<number>('id');
}

export async function addSignal(
	db: D1Database,
	id: number,
	voter: string,
	kind: 'sigue' | 'arreglado'
) {
	const result = await db
		.prepare(
			`insert into signals (report_id, voter, kind)
			 select id, ?2, ?3 from public_reports where id = ?1 and state <> 'arreglado'
			 on conflict (report_id, voter) do update set kind = excluded.kind, created_at = unixepoch()`
		)
		.bind(id, voter, kind)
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

const ADMIN_COLUMNS = `id, kind, status, lat, lng, place, description, photo_key, created_at,
	(select count(*) from signals where report_id = reports.id and signals.kind = 'arreglado') as fixed_signals`;

export async function listForReview(db: D1Database, statuses: Status[]) {
	const { results } = await db
		.prepare(
			`select ${ADMIN_COLUMNS} from reports
			 where status in (select value from json_each(?))
			 order by fixed_signals desc, created_at limit 200`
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
export async function reject(db: D1Database, id: number) {
	const { meta } = await db
		.prepare(
			`update reports set status = 'rechazado', place = '', description = '', photo_key = null
			 where id = ? and status = 'pendiente'`
		)
		.bind(id)
		.run();
	return meta.changes === 1;
}

const TRANSITIONS = {
	arreglar: { from: 'publicado', set: "status = 'arreglado', fixed_at = unixepoch()" },
	reabrir: {
		from: 'arreglado',
		set: "status = 'publicado', fixed_at = null, last_seen_at = unixepoch()"
	},
	ocultar: { from: 'publicado', set: "status = 'oculto'" },
	mostrar: { from: 'oculto', set: "status = 'publicado'" }
} as const;

export type Transition = keyof typeof TRANSITIONS;
export const isTransition = (value: unknown): value is Transition =>
	typeof value === 'string' && Object.hasOwn(TRANSITIONS, value);

export async function transition(db: D1Database, id: number, action: Transition) {
	const { from, set } = TRANSITIONS[action];
	const { meta } = await db
		.prepare(`update reports set ${set} where id = ? and status = ?`)
		.bind(id, from)
		.run();
	return meta.changes === 1;
}
