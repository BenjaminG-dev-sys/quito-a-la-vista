-- Fotos del arreglo que envían las personas. Sin published_at, la foto sigue en revisión.
create table fix_photos (
	id integer primary key autoincrement,
	report_id integer not null references reports (id) on delete cascade,
	photo_key text not null,
	on_site integer not null default 0 check (on_site in (0, 1)),
	created_at integer not null default (unixepoch()),
	published_at integer
);

create index fix_photos_report on fix_photos (report_id, published_at);

-- Al reabrir un daño se guarda aquí el arreglo que no duró.
create table reopenings (
	id integer primary key autoincrement,
	report_id integer not null references reports (id) on delete cascade,
	fixed_at integer not null,
	fix_source_name text,
	fix_source_url text,
	reopened_at integer not null default (unixepoch())
);

create index reopenings_report on reopenings (report_id);
