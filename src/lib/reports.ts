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

/** Cómo se comprobó un daño. Cada reporte muestra solo la más fuerte. */
export const VERIFICATIONS = {
	vecinos: 'Confirmado por vecinos',
	prensa: 'Informado por la prensa',
	revisado: 'Revisado'
} as const;

export const REJECT_REASONS = {
	repetido: { label: 'Ya está en el mapa', message: 'Ese daño ya estaba en el mapa.' },
	ubicacion: {
		label: 'No se puede ubicar',
		message: 'No pudimos identificar el lugar. Puedes enviarlo otra vez con el punto exacto.'
	},
	no_corresponde: {
		label: 'No es un daño de la lista',
		message: 'No es uno de los tipos de daño que muestra el mapa.'
	},
	datos_personales: {
		label: 'Tiene datos personales',
		message: 'Tenía datos personales. Puedes enviarlo otra vez sin ellos.'
	},
	otro: { label: 'Otro motivo', message: 'No cumple las normas de publicación.' }
} as const;

export type Verification = keyof typeof VERIFICATIONS;
export type RejectReason = keyof typeof REJECT_REASONS;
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
	onSiteConfirmations: number;
	verification: Verification;
	source: Source | null;
	fixSource: Source | null;
	isApproximate: boolean;
}

interface Source {
	name: string;
	url: string;
}

export type HistoryEvent = { at: number } & (
	| { kind: 'reportado' | 'arreglado'; source: Source | null }
	| { kind: 'publicado' | 'reabierto' }
	| { kind: 'confirmado'; count: number }
	| { kind: 'foto'; photoId: number }
);

export const isKind = (value: unknown): value is Kind =>
	typeof value === 'string' && Object.hasOwn(KINDS, value);

export const isRejectReason = (value: unknown): value is RejectReason =>
	typeof value === 'string' && Object.hasOwn(REJECT_REASONS, value);

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Todas las palabras deben aparecer, sin importar tildes ni mayúsculas. */
export function matches(
	report: Pick<PublicReport, 'kind' | 'place' | 'description'>,
	search: string
) {
	const text = plain(`${KINDS[report.kind].label} ${report.place} ${report.description}`);
	return plain(search)
		.split(/\s+/)
		.every((word) => text.includes(word));
}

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
