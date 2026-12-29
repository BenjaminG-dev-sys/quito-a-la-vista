import { error } from '@sveltejs/kit';

export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/**
 * Devuelve el JPEG sin metadatos: ni ubicación, ni fecha, ni datos del celular.
 * También descarta lo que venga después de la imagen, como el video de las "fotos en movimiento".
 * Devuelve null si el archivo no es un JPEG completo.
 */
export function cleanJpeg(input: Uint8Array): Uint8Array<ArrayBuffer> | null {
	if (input[0] !== 0xff || input[1] !== 0xd8) return null;
	const parts: Uint8Array[] = [input.subarray(0, 2)];
	let hasFrame = false;
	let hasScan = false;
	let i = 2;

	while (i + 1 < input.length) {
		if (input[i] !== 0xff) return null;
		const marker = input[i + 1];
		if (marker === 0xff) {
			i++;
			continue;
		}
		if (marker === 0xd9) {
			if (!hasFrame || !hasScan) return null;
			parts.push(input.subarray(i, i + 2));
			return concat(parts);
		}
		if (i + 3 >= input.length) return null;
		const length = (input[i + 2] << 8) | input[i + 3];
		let end = i + 2 + length;
		if (length < 2 || end > input.length) return null;

		const isMetadata = marker === 0xfe || (marker >= 0xe0 && marker <= 0xef && marker !== 0xee);
		if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) hasFrame = true;
		if (marker === 0xda) {
			hasScan = true;
			// Los datos comprimidos siguen hasta el próximo marcador real.
			for (;;) {
				end = input.indexOf(0xff, end);
				if (end === -1 || end + 1 >= input.length) return null;
				const next = input[end + 1];
				if (next !== 0 && !(next >= 0xd0 && next <= 0xd7)) break;
				end += next === 0 ? 2 : 1;
			}
		}
		if (!isMetadata) parts.push(input.subarray(i, end));
		i = end;
	}
	return null;
}

function concat(parts: Uint8Array[]) {
	const output = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
	let offset = 0;
	for (const part of parts) {
		output.set(part, offset);
		offset += part.length;
	}
	return output;
}

export type PhotoResult =
	{ key: string | null; error?: undefined } | { key?: undefined; error: string; isFull?: boolean };

export async function storePhoto(
	bucket: R2Bucket,
	file: FormDataEntryValue | null,
	folder: 'pendientes' | 'publicas',
	/** Se consulta solo con una foto válida: un archivo dañado no debe gastar el cupo. */
	hasRoom: () => Promise<boolean> = async () => true
): Promise<PhotoResult> {
	if (!(file instanceof File) || file.size === 0) return { key: null };
	if (file.size > MAX_PHOTO_BYTES)
		return { error: 'La foto pesa más de 8 MB. Elige una más liviana.' };
	const clean = cleanJpeg(new Uint8Array(await file.arrayBuffer()));
	if (!clean) return { error: 'No pudimos leer la foto. Usa una imagen JPG.' };
	if (!(await hasRoom())) return { error: 'Hoy ya no podemos recibir más fotos.', isFull: true };
	const key = `${folder}/${crypto.randomUUID()}.jpg`;
	await bucket.put(key, clean, { httpMetadata: { contentType: 'image/jpeg' } });
	return { key };
}

/** Entrega una foto solo si ya es pública. */
export async function publicPhotoResponse(bucket: R2Bucket, key: string | null) {
	const photo = key?.startsWith('publicas/') ? await bucket.get(key) : null;
	if (!photo) error(404, 'Esta foto no está disponible.');
	return new Response(photo.body as unknown as BodyInit, {
		// Corta, para que una foto oculta deje de verse pronto.
		headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=300' }
	});
}
