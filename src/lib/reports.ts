export const KINDS = {
	bache: { label: 'Bache o hueco', short: 'Baches' },
	socavon: { label: 'Hundimiento o socavón', short: 'Socavones' },
	fuga_agua: { label: 'Fuga de agua', short: 'Fugas de agua' },
	luminaria: { label: 'Luminaria o poste', short: 'Luminarias' },
	contenedor: { label: 'Contenedor de basura', short: 'Contenedores' }
} as const;

export const STATES = {
	abierto: 'Abierto',
	sin_confirmar: 'Sin confirmar',
	arreglado: 'Arreglado'
} as const;

export type Kind = keyof typeof KINDS;
export type State = keyof typeof STATES;

export interface PublicReport {
	id: number;
	kind: Kind;
	state: State;
	lat: number;
	lng: number;
	place: string;
	description: string;
	hasPhoto: boolean;
	createdAt: number;
	lastSeenAt: number;
	fixedAt: number | null;
	confirmations: number;
	source: { name: string; url: string } | null;
	isApproximate: boolean;
}

export const isKind = (value: unknown): value is Kind =>
	typeof value === 'string' && Object.hasOwn(KINDS, value);

/** Días que el daño estuvo o sigue abierto. Las fechas van en segundos. */
export function daysOpen(
	report: Pick<PublicReport, 'createdAt' | 'fixedAt'>,
	now = Date.now() / 1000
) {
	return Math.max(0, Math.floor(((report.fixedAt ?? now) - report.createdAt) / 86400));
}

export const formatDays = (days: number) =>
	days === 0 ? 'menos de un día' : days === 1 ? '1 día' : `${days} días`;

const date = new Intl.DateTimeFormat('es-EC', { dateStyle: 'long', timeZone: 'America/Guayaquil' });
export const formatDate = (seconds: number) => date.format(seconds * 1000);
