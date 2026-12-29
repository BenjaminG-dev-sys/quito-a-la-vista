import { expect, test } from 'vitest';
import { cleanJpeg, storePhoto } from './photos.ts';

const segment = (marker: number, text: string) => {
	const body = new TextEncoder().encode(text);
	return [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff, ...body];
};
const START = [0xff, 0xd8];
const END = [0xff, 0xd9];
const FRAME = segment(0xc0, 'cuadro');
// Incluye un 0xFF escapado y un marcador de reinicio, que son parte de la imagen.
const SCAN = [...segment(0xda, 'inicio'), 1, 0xff, 0x00, 2, 0xff, 0xd3, 3];
const clean = (bytes: number[]) => cleanJpeg(new Uint8Array(bytes));

test('quita la ubicación y los comentarios sin tocar la imagen', () => {
	const input = [
		...START,
		...segment(0xe0, 'JFIF'),
		...segment(0xe1, 'Exif GPS -0.22'),
		...segment(0xfe, 'comentario'),
		...FRAME,
		...SCAN,
		...END
	];
	expect([...clean(input)!]).toEqual([...START, ...FRAME, ...SCAN, ...END]);
});

test('conserva los JPEG progresivos y descarta lo que sigue a la imagen', () => {
	const image = [...START, ...FRAME, ...SCAN, ...segment(0xc4, 'tabla'), ...SCAN, ...END];
	expect([...clean([...image, ...segment(0xe1, 'Exif oculto')])!]).toEqual(image);
});

test.each([
	['vacío', []],
	['otro formato', [0x89, 0x50, 0x4e, 0x47]],
	['cortado', [...START, ...FRAME, ...SCAN]],
	['sin imagen', [...START, ...END]],
	['largo falso', [...START, 0xff, 0xe1, 0xff, 0xff, 1]]
])('rechaza un archivo %s', (_, bytes) => expect(clean(bytes)).toBeNull());

test('un archivo que no es una foto no gasta el cupo del día', async () => {
	let used = 0;
	let isOpen = true;
	const saved: string[] = [];
	const bucket = { put: async (key: string) => saved.push(key) } as unknown as R2Bucket;
	const store = (bytes: number[]) =>
		storePhoto(bucket, new File([new Uint8Array(bytes)], 'x.jpg'), 'pendientes', async () => {
			used++;
			return isOpen;
		});
	expect((await store([1, 2, 3])).error).toContain('No pudimos leer');
	expect(used).toBe(0);
	expect((await store([...START, ...FRAME, ...SCAN, ...END])).key).toMatch(/^pendientes\//);
	expect(used).toBe(1);
	isOpen = false;
	expect(await store([...START, ...FRAME, ...SCAN, ...END])).toMatchObject({ isFull: true });
	expect(saved).toHaveLength(1);
});
