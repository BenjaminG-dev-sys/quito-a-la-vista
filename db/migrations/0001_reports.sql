create extension if not exists postgis;

create table reports (
	id bigint generated always as identity primary key,
	kind text not null check (
		kind in ('bache', 'socavon', 'fuga_agua', 'luminaria', 'contenedor')
	),
	status text not null default 'pendiente' check (
		status in ('pendiente', 'publicado', 'sin_confirmar', 'arreglado', 'rechazado', 'oculto')
	),
	location geography(point, 4326) not null,
	description text not null default '' check (char_length(description) <= 500),
	photo_key text,
	created_at timestamptz not null default now(),
	published_at timestamptz,
	fixed_at timestamptz,
	constraint visible_has_date check (
		status not in ('publicado', 'sin_confirmar', 'arreglado') or published_at is not null
	),
	constraint fixed_has_date check (status <> 'arreglado' or fixed_at is not null)
);

-- Toda lectura pública pasa por esta vista: lo pendiente, rechazado u oculto nunca sale de aquí.
create view public_reports as
select id, kind, status, location, description, photo_key, published_at, fixed_at
from reports
where status in ('publicado', 'sin_confirmar', 'arreglado');

create index reports_public_location on reports using gist (location)
where status in ('publicado', 'sin_confirmar', 'arreglado');

create index reports_pending on reports (created_at) where status = 'pendiente';
