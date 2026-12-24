// La carpeta lleva el punto en clave: con ".txt", Cloudflare leería este código como texto.
export function GET({ url: { origin } }) {
	return new Response(
		`# Quito a la Vista

> Mapa público e independiente de baches, socavones, fugas de agua, luminarias y contenedores dañados en Quito, Ecuador. No es del Municipio ni le envía los reportes.

Los datos salen de la prensa y de reportes de personas, revisados antes de publicarse. No incluyen todos los daños de la ciudad. Más reportes en un barrio no significan que tenga más daños.

## Datos

- [GeoJSON](${origin}/datos/reportes.geojson): todos los reportes públicos, con estado, fechas y fuente
- [CSV](${origin}/datos/reportes.csv): los mismos datos en tabla
- Licencia: ODbL 1.0. Cita a Quito a la Vista.

## Páginas

- [Mapa](${origin}/): daños por tipo y estado
- [Panorama](${origin}/panorama): totales por tipo y daños más antiguos
- [Cómo funciona](${origin}/acerca): cómo se revisa y verifica cada daño, y canales oficiales
`,
		{ headers: { 'content-type': 'text/plain; charset=utf-8' } }
	);
}
