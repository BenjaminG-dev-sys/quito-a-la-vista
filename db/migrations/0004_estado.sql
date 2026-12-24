-- Conteos por día. No guardan quién visitó, desde dónde ni con qué dispositivo.
create table metrics (
	day text not null,
	name text not null,
	route text not null,
	count integer not null default 0,
	primary key (day, name, route)
) without rowid;

-- Fallas agrupadas: la misma falla suma en la misma fila.
create table errors (
	fingerprint text primary key,
	origin text not null check (origin in ('servidor', 'navegador')),
	route text not null,
	message text not null,
	count integer not null default 1,
	first_seen integer not null default (unixepoch()),
	last_seen integer not null default (unixepoch())
) without rowid;

create index errors_last_seen on errors (origin, last_seen);
