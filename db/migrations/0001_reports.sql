create table reports (
	id integer primary key autoincrement,
	kind text not null check (kind in ('bache', 'socavon', 'fuga_agua', 'luminaria', 'contenedor')),
	status text not null default 'pendiente' check (
		status in ('pendiente', 'publicado', 'arreglado', 'rechazado', 'oculto')
	),
	lat real not null check (lat between -1 and 1),
	lng real not null check (lng between -80 and -78),
	place text not null default '' check (length(place) <= 120),
	description text not null default '' check (length(description) <= 500),
	photo_key text,
	-- Solo para daños tomados de una nota publicada, no de un reporte del sitio.
	source_name text,
	source_url text check (source_url like 'https://%'),
	is_approximate integer not null default 0 check (is_approximate in (0, 1)),
	created_at integer not null default (unixepoch()),
	published_at integer,
	last_seen_at integer not null default (unixepoch()),
	fixed_at integer,
	check (status not in ('publicado', 'arreglado') or published_at is not null),
	check (status <> 'arreglado' or fixed_at is not null),
	check ((source_name is null) = (source_url is null))
);

create index reports_status on reports (status, created_at);

-- Una señal por navegador y reporte. "voter" es un código irreversible, no una IP.
create table signals (
	report_id integer not null references reports (id) on delete cascade,
	voter text not null,
	kind text not null check (kind in ('sigue', 'arreglado')),
	created_at integer not null default (unixepoch()),
	primary key (report_id, voter)
) without rowid;

create table attempts (
	key text primary key,
	count integer not null,
	expires_at integer not null
) without rowid;

create table settings (key text primary key, value text not null) without rowid;

-- Toda lectura pública pasa por esta vista: lo pendiente, rechazado u oculto nunca sale de aquí.
-- Un daño que nadie confirma en 60 días deja de mostrarse como abierto.
create view public_reports as
select
	id, kind,
	case
		when status = 'arreglado' then 'arreglado'
		when last_seen_at < unixepoch() - 60 * 86400 then 'sin_confirmar'
		else 'abierto'
	end as state,
	lat, lng, place, description, photo_key,
	source_name, source_url, is_approximate, created_at, last_seen_at, fixed_at,
	(select count(*) from signals where report_id = reports.id and signals.kind = 'sigue') as confirmations
from reports
where status in ('publicado', 'arreglado');
