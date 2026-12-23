import { KINDS, STATES, VERIFICATIONS, type PublicReport } from '#lib/reports.ts';

const iso = (seconds: number | null) =>
	seconds === null ? '' : new Date(seconds * 1000).toISOString();

const toRecord = (report: PublicReport) => ({
	id: report.id,
	tipo: KINDS[report.kind].label,
	estado: STATES[report.state],
	lugar: report.place,
	descripcion: report.description,
	confirmaciones: report.confirmations,
	fuente: report.source?.name ?? 'Reporte de una persona',
	enlace_fuente: report.source?.url ?? '',
	ubicacion_aproximada: report.isApproximate ? 'sí' : 'no',
	reportado: iso(report.createdAt),
	visto_por_ultima_vez: iso(report.lastSeenAt),
	arreglado: iso(report.fixedAt),
	enlace_arreglo: report.fixSource?.url ?? '',
	verificacion: VERIFICATIONS[report.verification],
	confirmaciones_en_el_lugar: report.onSiteConfirmations
});

function csvCell(value: string | number) {
	let text = String(value);
	// Evita que una hoja de cálculo ejecute el texto como fórmula.
	if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
	return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(reports: PublicReport[]) {
	const columns = [
		'id',
		'tipo',
		'estado',
		'lugar',
		'descripcion',
		'confirmaciones',
		'fuente',
		'enlace_fuente',
		'ubicacion_aproximada',
		'reportado',
		'visto_por_ultima_vez',
		'arreglado',
		'enlace_arreglo',
		'verificacion',
		'confirmaciones_en_el_lugar',
		'latitud',
		'longitud'
	];
	const rows = reports.map((report) =>
		[...Object.values(toRecord(report)), report.lat, report.lng].map(csvCell).join(',')
	);
	return `\uFEFF${[columns.join(','), ...rows].join('\r\n')}\r\n`;
}

export const toGeoJson = (reports: PublicReport[]) => ({
	type: 'FeatureCollection',
	license: 'ODbL-1.0',
	features: reports.map((report) => ({
		type: 'Feature',
		id: report.id,
		geometry: { type: 'Point', coordinates: [report.lng, report.lat] },
		properties: toRecord(report)
	}))
});
