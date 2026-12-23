import type { HistoryEvent, Kind, PublicReport } from '#lib/reports.ts';
import type { Status } from './reports.ts';

const MAX_PENDING_PER_REPORT = 5;

/** Guarda una foto del arreglo para revisarla. Devuelve false si el daño no es público o ya tiene varias. */
export async function addFixPhoto(
	db: D1Database,
	reportId: number,
	photoKey: string,
	isOnSite: boolean
) {
	const { meta } = await db
		.prepare(
			`insert into fix_photos (report_id, photo_key, on_site)
			 select id, ?2, ?3 from public_reports
			 where id = ?1 and (
				select count(*) from fix_photos where report_id = ?1 and published_at is null
			 ) < ${MAX_PENDING_PER_REPORT}`
		)
		.bind(reportId, photoKey, Number(isOnSite))
		.run();
	return meta.changes === 1;
}

export interface FixPhoto {
	id: number;
	reportId: number;
	photoKey: string;
	isOnSite: number;
	createdAt: number;
	publishedAt: number | null;
	kind: Kind;
	place: string;
	status: Status;
	hasBefore: number;
	/** El daño sigue abierto y no se reabrió después de la foto: publicarla lo da por arreglado. */
	marksFixed: number;
	/** Alguien vio el daño después de que llegó la foto. */
	seenLater: number;
}

const MARKS_FIXED = `reports.status = 'publicado' and not exists (
	select 1 from reopenings where report_id = reports.id and reopened_at > fix_photos.created_at
)`;

const FIX_PHOTOS = `select
		fix_photos.id, report_id as reportId, fix_photos.photo_key as photoKey,
		fix_photos.on_site as isOnSite, fix_photos.created_at as createdAt,
		fix_photos.published_at as publishedAt, reports.kind, place, status,
		reports.photo_key is not null as hasBefore,
		${MARKS_FIXED} as marksFixed,
		last_seen_at > fix_photos.created_at as seenLater
	from fix_photos join reports on reports.id = report_id`;

export async function listFixPhotos(db: D1Database) {
	const { results } = await db
		.prepare(`${FIX_PHOTOS} order by publishedAt is not null, createdAt desc limit 200`)
		.all<FixPhoto>();
	return results;
}

export const countPendingFixPhotos = async (db: D1Database) =>
	(await db
		.prepare('select count(*) as total from fix_photos where published_at is null')
		.first<number>('total')) ?? 0;

export const getFixPhoto = (db: D1Database, id: number) =>
	db.prepare(`${FIX_PHOTOS} where fix_photos.id = ?`).bind(id).first<FixPhoto>();

/** Publica la copia ya cubierta. Si el daño seguía abierto, se arregló el día en que llegó la foto. */
export async function publishFixPhoto(db: D1Database, id: number, publicKey: string) {
	const [published] = await db.batch([
		db
			.prepare(
				`update fix_photos set photo_key = ?2, published_at = unixepoch()
				 where id = ?1 and published_at is null
					and report_id in (select id from public_reports)`
			)
			.bind(id, publicKey),
		// La clave nueva demuestra que esta acción, y no otra, publicó la foto.
		db
			.prepare(
				`update reports set status = 'arreglado', fixed_at = fix_photos.created_at
				 from fix_photos
				 where fix_photos.id = ?1 and fix_photos.photo_key = ?2
					and reports.id = fix_photos.report_id and ${MARKS_FIXED}`
			)
			.bind(id, publicKey)
	]);
	return published.meta.changes === 1;
}

/** Borra la foto y devuelve su clave, para eliminar también el archivo. */
export const deleteFixPhoto = (db: D1Database, id: number) =>
	db
		.prepare('delete from fix_photos where id = ? returning photo_key')
		.bind(id)
		.first<string>('photo_key');

export const publicFixPhotoKey = (db: D1Database, id: number) =>
	db
		.prepare(
			`select fix_photos.photo_key from fix_photos
			 join public_reports on public_reports.id = report_id
			 where fix_photos.id = ? and published_at is not null`
		)
		.bind(id)
		.first<string>('photo_key');

/** Lo que pasó con un daño, en orden. Recibe un reporte que ya es público. */
export async function getHistory(db: D1Database, report: PublicReport): Promise<HistoryEvent[]> {
	const [publication, confirmation, reopenings, photos] = await db.batch<Record<string, never>>([
		db.prepare('select published_at from reports where id = ?').bind(report.id),
		db
			.prepare(
				`select count(*) as count, max(created_at) as at from signals
				 where report_id = ? and kind = 'sigue'`
			)
			.bind(report.id),
		db.prepare('select * from reopenings where report_id = ? order by id').bind(report.id),
		db
			.prepare(
				`select id, created_at from fix_photos
				 where report_id = ? and published_at is not null order by id`
			)
			.bind(report.id)
	]);

	const events: HistoryEvent[] = [
		{ kind: 'reportado', at: report.createdAt, source: report.source }
	];
	// En los daños de prensa, esa fecha solo dice cuándo se cargó la nota.
	if (!report.source) events.push({ kind: 'publicado', at: publication.results[0].published_at });
	const { count, at } = confirmation.results[0];
	if (count) events.push({ kind: 'confirmado', at, count });
	for (const row of reopenings.results) {
		events.push(
			{
				kind: 'arreglado',
				at: row.fixed_at,
				source: row.fix_source_url && { name: row.fix_source_name, url: row.fix_source_url }
			},
			{ kind: 'reabierto', at: row.reopened_at }
		);
	}
	if (report.fixedAt) {
		events.push({ kind: 'arreglado', at: report.fixedAt, source: report.fixSource });
	}
	for (const row of photos.results) {
		events.push({ kind: 'foto', at: row.created_at, photoId: row.id });
	}
	return events.sort((a, b) => a.at - b.at);
}
