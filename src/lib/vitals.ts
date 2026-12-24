/** Límites que usa Google: hasta el primero es buena; pasado el segundo, mala. */
export const VITALS = {
	lcp: { label: 'Carga del contenido', limits: [2500, 4000] },
	inp: { label: 'Respuesta al tocar', limits: [200, 500] },
	cls: { label: 'Estabilidad al cargar', limits: [0.1, 0.25] }
} as const;

export type Vital = keyof typeof VITALS;
export const isVital = (value: unknown): value is Vital =>
	typeof value === 'string' && Object.hasOwn(VITALS, value);

export function rate(vital: Vital, value: number) {
	const [good, poor] = VITALS[vital].limits;
	return value <= good ? 'buena' : value <= poor ? 'regular' : 'mala';
}
