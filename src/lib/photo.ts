/** Reduce la foto en el celular antes de subirla. Volver a dibujarla también borra sus metadatos. */
export async function shrinkPhoto(file: Blob, maxSide = 1600) {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	return canvasToFile(canvas);
}

export async function canvasToFile(canvas: HTMLCanvasElement) {
	const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
	if (!blob) throw new Error('El navegador no pudo guardar la foto.');
	return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}

export function setInputFile(input: HTMLInputElement, file: File) {
	const transfer = new DataTransfer();
	transfer.items.add(file);
	input.files = transfer.files;
}
