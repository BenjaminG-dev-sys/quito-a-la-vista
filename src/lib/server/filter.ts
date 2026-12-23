import { isKind } from '#lib/reports.ts';
import type { StateFilter } from './reports.ts';

const STATES: StateFilter[] = ['abiertos', 'arreglados', 'todos'];

export function readFilter({ searchParams }: URL) {
	const kind = searchParams.get('tipo');
	return {
		kind: isKind(kind) ? kind : null,
		state: STATES.find((name) => name === searchParams.get('estado')) ?? 'abiertos',
		search: (searchParams.get('buscar') ?? '').trim().slice(0, 80)
	};
}
