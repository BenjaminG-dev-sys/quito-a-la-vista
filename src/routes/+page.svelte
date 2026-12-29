<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import ReportMap from '#lib/components/ReportMap.svelte';
	import ReportRow from '#lib/components/ReportRow.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { getFix, metersBetween, type Point } from '#lib/geo/distance.ts';
	import { KINDS, type Kind, type PublicReport } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const states = [
		['abiertos', 'Sin arreglo'],
		['arreglados', 'Arreglados'],
		['todos', 'Todos']
	] as const;

	const NEAREST = 25;
	let position = $state.raw<Point | null>(null);
	let nearest = $state.raw<{ report: PublicReport; meters: number }[] | null>(null);
	let isLocating = $state(false);
	// Sin JavaScript el botón no haría nada, así que no aparece.
	let isMounted = $state(false);
	onMount(() => {
		isMounted = true;
	});
	let nearMessage = $state('');

	// En pantallas anchas se desplaza el panel, no la página: SvelteKit no lo mueve ni lo recuerda.
	let panel: HTMLElement;
	export const snapshot = {
		capture: () => panel.scrollTop,
		restore: (top: number) => (panel.scrollTop = top)
	};
	afterNavigate(({ from, to, type }) => {
		nearMessage = '';
		const pageOf = (target: typeof to) => target?.url.searchParams.get('pagina') ?? null;
		if (type === 'link' && pageOf(from) !== pageOf(to)) panel.scrollTop = 0;
	});

	async function toggleNear() {
		nearMessage = '';
		if (position) {
			position = null;
			return;
		}
		isLocating = true;
		try {
			position = await getFix();
		} catch {
			nearMessage = 'No pudimos obtener tu ubicación. Revisa el permiso o busca por barrio.';
		}
		isLocating = false;
	}

	// La lista se ordena aquí: el servidor no recibe la ubicación.
	$effect(() => {
		const from = position;
		const query = {
			tipo: data.kind ?? '',
			estado: data.state,
			buscar: data.search
		};
		nearest = null;
		if (!from) return;
		const controller = new AbortController();
		(async () => {
			const response = await fetch(`/api/reportes?${new URLSearchParams(query)}`, {
				signal: controller.signal
			});
			if (!response.ok) throw new Error(`Respuesta ${response.status}`);
			const reports: PublicReport[] = await response.json();
			nearest = reports
				.map((report) => ({ report, meters: metersBetween(from, report) }))
				.sort((a, b) => a.meters - b.meters)
				.slice(0, NEAREST);
		})().catch((error) => {
			if (controller.signal.aborted) return;
			console.error('No se pudo ordenar por distancia:', error);
			position = null;
			nearMessage = 'No pudimos ordenar la lista. Intenta de nuevo.';
		});
		return () => controller.abort();
	});

	const rows = $derived(nearest ?? data.reports.map((report) => ({ report, meters: undefined })));

	interface Changes {
		tipo?: Kind | null;
		estado?: string;
		pagina?: number;
		buscar?: string;
	}
	function link(changes: Changes) {
		const next = {
			tipo: data.kind,
			estado: data.state as string,
			buscar: data.search,
			pagina: 1,
			...changes
		};
		const query = [
			next.tipo && `tipo=${next.tipo}`,
			next.estado !== 'abiertos' && `estado=${next.estado}`,
			next.buscar && `buscar=${encodeURIComponent(next.buscar)}`,
			next.pagina > 1 && `pagina=${next.pagina}`
		].filter(Boolean);
		return query.length ? `/?${query.join('&')}` : '/';
	}
</script>

<Seo
	title="Daños en las calles de Quito"
	description="Mapa público de baches, socavones, fugas de agua, luminarias y contenedores dañados en Quito. Repórtalos sin crear una cuenta."
	data={{
		'@type': 'WebSite',
		name: 'Quito a la Vista',
		url: `${page.url.origin}/`,
		inLanguage: 'es-EC',
		description: 'Mapa público e independiente de daños en las calles de Quito, Ecuador.'
	}}
/>

<div class="explore">
	<ReportMap points={data.points} label="Mapa de daños reportados. La lista contiene lo mismo." />

	<div class="panel" bind:this={panel}>
		<h1>Daños en las calles de Quito</h1>

		<form class="search" action="/" role="search" data-sveltekit-reset="false">
			{#if data.kind}<input type="hidden" name="tipo" value={data.kind} />{/if}
			{#if data.state !== 'abiertos'}
				<input type="hidden" name="estado" value={data.state} />
			{/if}
			<label class="field">
				Calle, barrio o daño
				<input type="search" name="buscar" maxlength="80" value={data.search} />
			</label>
			<button class="btn" type="submit">Buscar</button>
		</form>

		<nav class="groove" aria-label="Estado">
			{#each states as [value, label] (value)}
				<a
					href={link({ estado: value })}
					data-sveltekit-reset="false"
					aria-current={data.state === value ? 'true' : undefined}
				>
					{label}
				</a>
			{/each}
		</nav>

		<nav class="kinds" aria-label="Tipo de daño">
			<a
				href={link({ tipo: null })}
				data-sveltekit-reset="false"
				aria-current={data.kind === null ? 'true' : undefined}
			>
				Todos
			</a>
			{#each Object.entries(KINDS) as [value, { short }] (value)}
				<a
					href={link({ tipo: value as Kind })}
					data-sveltekit-reset="false"
					aria-current={data.kind === value ? 'true' : undefined}
				>
					{short}
				</a>
			{/each}
		</nav>

		{#if data.reports.length}
			<div class="bar">
				<p class="help" role="status">
					{#if isLocating}Buscando tu ubicación…
					{:else if nearMessage}{nearMessage}
					{:else}{data.total === 1 ? '1 reporte' : `${data.total} reportes`}{data.search
							? ` con «${data.search}»`
							: ''}{nearest
							? nearest.length < data.total
								? `. Ves los ${NEAREST} más cercanos`
								: ', del más cercano al más lejano'
							: ''}{/if}
				</p>
				{#if isMounted}
					<button
						class="btn"
						type="button"
						aria-pressed={position !== null}
						disabled={isLocating}
						onclick={toggleNear}
					>
						Cerca de mí
					</button>
				{/if}
			</div>
			<ul class="reports">
				{#each rows as { report, meters } (report.id)}
					<li><ReportRow {report} {meters} /></li>
				{/each}
			</ul>
			{#if data.pages > 1 && !nearest}
				<nav class="row" aria-label="Páginas">
					{#if data.page > 1}<a class="btn" href={link({ pagina: data.page - 1 })}>
							Anteriores
						</a>{/if}
					<span class="help">Página {data.page} de {data.pages}</span>
					{#if data.page < data.pages}
						<a class="btn" href={link({ pagina: data.page + 1 })}>Siguientes</a>
					{/if}
				</nav>
			{/if}
		{:else}
			<div class="empty">
				<p>
					{data.search
						? `No encontramos daños con «${data.search}» en este filtro.`
						: data.state === 'arreglados'
							? 'Todavía no hay daños arreglados con este filtro.'
							: 'Todavía no hay daños publicados con este filtro.'}
				</p>
				{#if data.search}<a class="btn" href={link({ buscar: '' })}>Quitar la búsqueda</a>{/if}
				<a class="btn" href="/reportar">Reportar un daño</a>
			</div>
		{/if}
	</div>
</div>
