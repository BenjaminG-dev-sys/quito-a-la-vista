-- "on_site" guarda solo sí (1) o no (0): el navegador compara la ubicación y nunca la envía.
alter table reports add column on_site integer not null default 0 check (on_site in (0, 1));
-- Código irreversible del enlace de seguimiento. El enlace solo lo tiene quien reportó.
alter table reports add column tracking_hash text;
alter table reports add column reject_reason text check (
	reject_reason in ('repetido', 'ubicacion', 'no_corresponde', 'datos_personales', 'otro')
);
-- Nota que informa el arreglo, si la hay.
alter table reports add column fix_source_name text;
alter table reports add column fix_source_url text check (
	fix_source_url is null or (fix_source_url like 'https://%' and fix_source_name is not null)
);
alter table signals add column on_site integer not null default 0 check (on_site in (0, 1));

create unique index reports_tracking on reports (tracking_hash);

drop view public_reports;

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
	fix_source_name, fix_source_url,
	(select count(*) from signals where report_id = reports.id and signals.kind = 'sigue') as confirmations,
	(
		select count(*) from signals
		where report_id = reports.id and signals.kind = 'sigue' and signals.on_site = 1
	) as on_site_confirmations
from reports
where status in ('publicado', 'arreglado');
