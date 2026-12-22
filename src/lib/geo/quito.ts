// Límite del cantón Quito, © colaboradores de OpenStreetMap (ODbL), relación 113714, simplificado.
import boundary from './quito.json' with { type: 'json' };

export const quito = boundary as { type: 'MultiPolygon'; coordinates: [number, number][][][] };
export const CENTER: [number, number] = [-78.4869, -0.2];

export function isInQuito(lat: number, lng: number) {
	let inside = false;
	for (const ring of quito.coordinates.flat()) {
		for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
			const [x1, y1] = ring[i];
			const [x2, y2] = ring[j];
			if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1)
				inside = !inside;
		}
	}
	return inside;
}
