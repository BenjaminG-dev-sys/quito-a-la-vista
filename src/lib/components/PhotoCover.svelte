<script lang="ts">
	import { canvasToFile } from '#lib/photo.ts';

	/** Recibe null mientras la copia cubierta no está lista: la anterior ya no vale. */
	let { src, onready }: { src: string; onready: (file: File | null) => void } = $props();

	type Box = { x: number; y: number; w: number; h: number };
	let boxes = $state<Box[]>([]);
	let draft = $state<Box | null>(null);
	let status = $state<'cargando' | 'listo' | 'error'>('cargando');
	let canvas: HTMLCanvasElement;
	let image: HTMLImageElement | undefined;

	function mount(element: HTMLCanvasElement) {
		canvas = element;
		const photo = new Image();
		photo.onload = () => {
			image = photo;
			canvas.width = photo.naturalWidth;
			canvas.height = photo.naturalHeight;
			status = 'listo';
			draw();
			save();
		};
		photo.onerror = () => (status = 'error');
		photo.src = src;
	}

	function draw() {
		if (!image) return;
		const context = canvas.getContext('2d')!;
		context.drawImage(image, 0, 0);
		// Un bloque sólido no se puede revertir; un desenfoque suave a veces sí.
		context.fillStyle = getComputedStyle(canvas).color;
		for (const box of draft ? [...boxes, draft] : boxes)
			context.fillRect(box.x, box.y, box.w, box.h);
	}

	let turn = 0;
	async function save() {
		const current = ++turn;
		onready(null);
		try {
			const file = await canvasToFile(canvas);
			if (current === turn) onready(file);
		} catch (cause) {
			console.error('No se pudo guardar la foto cubierta:', cause);
			status = 'error';
		}
	}

	function position(event: PointerEvent) {
		const rect = canvas.getBoundingClientRect();
		return {
			x: ((event.clientX - rect.left) / rect.width) * canvas.width,
			y: ((event.clientY - rect.top) / rect.height) * canvas.height
		};
	}

	let origin = { x: 0, y: 0 };
	function start(event: PointerEvent) {
		if (status !== 'listo') return;
		turn++;
		onready(null);
		canvas.setPointerCapture(event.pointerId);
		origin = position(event);
		draft = { ...origin, w: 0, h: 0 };
	}
	function move(event: PointerEvent) {
		if (!draft) return;
		const point = position(event);
		draft = {
			x: Math.min(origin.x, point.x),
			y: Math.min(origin.y, point.y),
			w: Math.abs(point.x - origin.x),
			h: Math.abs(point.y - origin.y)
		};
		draw();
	}
	function finish() {
		if (!draft) return;
		if (draft.w > 4 && draft.h > 4) boxes.push(draft);
		draft = null;
		draw();
		save();
	}
	function undo() {
		boxes.pop();
		draw();
		save();
	}
</script>

<div class="cover">
	<canvas
		{@attach mount}
		aria-label="Foto del reporte. Arrastra para cubrir caras y placas."
		onpointerdown={start}
		onpointermove={move}
		onpointerup={finish}
		onpointercancel={finish}
	></canvas>
	{#if status === 'error'}
		<p class="error">No pudimos preparar la foto. Actualiza la página.</p>
	{:else}
		<div class="row">
			<p class="help">Arrastra sobre la foto para cubrir caras y placas.</p>
			<button type="button" class="btn" onclick={undo} disabled={boxes.length === 0}>
				Deshacer
			</button>
		</div>
	{/if}
</div>
