-- Arreglos informados por la prensa. Se carga después de reportes-prensa.sql y se puede repetir.
with novedades (source_url, place, fixed, fix_name, fix_url) as (
values
	('https://www.elcomercio.com/actualidad/quito/barrios-quito-sin-agua-rotura-tuberia-este-martes/', 'Calle Rodrigo de Chávez, La Villaflora', '2026-07-28', 'Quito Informa', 'https://quitoinforma.quito.gob.ec/2026/07/28/municipio-de-quito-reparo-tuberia-matriz-en-el-sector-de-la-villaflora/'),
	('https://www.primicias.ec/quito/corte-agua-ruptura-tuberia-tanqueros-municipio-mariscal-colon-134597/', 'Av. República y av. Eloy Alfaro, La Carolina', '2026-10-09', 'El Comercio', 'https://www.elcomercio.com/actualidad/quito/concluyen-trabajos-en-tuberia-que-dejo-sin-agua-a-barrios-de-quito/'),
	('https://www.elcomercio.com/actualidad/quito/hundimiento-en-la-av-eloy-alfaro-tras-tormenta-electrica/', 'Av. Eloy Alfaro y De las Higueras', '2026-10-22', 'El Universo', 'https://www.eluniverso.com/comunidad/quito/quito-ecuador-epmaps-tuberias-de-quito-barrios-afectados-por-las-lluvias-lluvias-de-octubre-en-quito-socavon-en-la-eloy-alfaro-barrios-en-300-barrios-en-riesgo-lluvias-eloy-alfaro-subterranea-tuberias-nota/'),
	('https://www.primicias.ec/quito/cierre-vial-avenida-ilalo-conocoto-triangulo-valle-chillos-hundimiento-lluvias-136145/', 'Av. Ilaló y Alberto Acosta Soberón, cerca de El Triángulo, Conocoto', '2026-10-31', 'Teleamazonas', 'https://www.teleamazonas.com/actualidad/noticias/quito/concluye-reparacion-tuberia-rota-av-ilalo-conocoto-131894/')
)
update reports set
	status = 'arreglado',
	fixed_at = unixepoch(novedades.fixed || ' 17:00'),
	last_seen_at = unixepoch(novedades.fixed || ' 17:00'),
	fix_source_name = novedades.fix_name,
	fix_source_url = novedades.fix_url
from novedades
where reports.source_url = novedades.source_url
	and reports.place = novedades.place
	and reports.status = 'publicado'
	-- Si ese mismo arreglo no duró y se reabrió, repetir la carga no debe cerrarlo otra vez.
	and not exists (
		select 1 from reopenings
		where reopenings.report_id = reports.id and reopenings.fix_source_url = novedades.fix_url
	);
