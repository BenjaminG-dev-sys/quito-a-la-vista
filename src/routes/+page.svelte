<script lang="ts">
	import { page } from '$app/state';
	import ReportMap from '#lib/components/ReportMap.svelte';
	import ReportRow from '#lib/components/ReportRow.svelte';
	import { KINDS, type Kind } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const states = [
		['abiertos', 'Sin arreglo'],
		['arreglados', 'Arreglados'],
		['todos', 'Todos']
	] as const;

	function link(changes: { tipo?: Kind | null; estado?: string; pagina?: number }) {
		const next = { tipo: data.kind, estado: data.state as string, pagina: 1, ...changes };
		const query = [
			next.tipo && `tipo=${next.tipo}`,
			next.estado !== 'abiertos' && `estado=${next.estado}`,
			next.pagina > 1 && `pagina=${next.pagina}`
		].filter(Boolean);
		return query.length ? `/?${query.join('&')}` : '/';
	}
</script>

<svelte:head>
	<title>Daños en las calles de Quito | Quito a la Vista</title>
	<meta
		name="description"
		content="Mapa público de baches, socavones, fugas de agua, luminarias y contenedores dañados en Quito."
	/>
	<meta property="og:title" content="Daños en las calles de Quito" />
	<meta
		property="og:description"
		content="Mira los daños en el mapa, reporta uno o confirma si ya lo arreglaron."
	/>
	<meta property="og:image" content="{page.url.origin}/compartir.png" />
</svelte:head>

<div class="explore">
	<ReportMap points={data.points} label="Mapa de daños reportados. La lista contiene lo mismo." />

	<div class="panel">
		<h1>Daños en las calles de Quito</h1>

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
			<p class="help" role="status">
				{data.total === 1 ? '1 reporte' : `${data.total} reportes`}
			</p>
			<ul class="reports">
				{#each data.reports as report (report.id)}
					<li><ReportRow {report} /></li>
				{/each}
			</ul>
			{#if data.pages > 1}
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
					{data.state === 'arreglados'
						? 'Todavía no hay daños arreglados con este filtro.'
						: 'Todavía no hay daños publicados con este filtro.'}
				</p>
				<a class="btn" href="/reportar">Reportar un daño</a>
			</div>
		{/if}
	</div>
</div>
