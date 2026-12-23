<script lang="ts">
	import ReportRow from '#lib/components/ReportRow.svelte';
	import { formatDays, KINDS, VERIFICATIONS, type Kind, type Verification } from '#lib/reports.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const pending = $derived(data.total - data.states.arreglado);
	const verifications = Object.entries(VERIFICATIONS) as [Verification, string][];
	const parts = (states: typeof data.states) =>
		[
			states.abierto && `${states.abierto} ${states.abierto === 1 ? 'abierto' : 'abiertos'}`,
			states.sin_confirmar && `${states.sin_confirmar} sin confirmar`,
			states.arreglado &&
				`${states.arreglado} ${states.arreglado === 1 ? 'arreglado' : 'arreglados'}`
		]
			.filter(Boolean)
			.join(', ');
</script>

<svelte:head>
	<title>Panorama de los daños | Quito a la Vista</title>
	<meta
		name="description"
		content="Cuántos daños hay en el mapa por tipo y estado, y cuáles llevan más tiempo sin arreglo."
	/>
</svelte:head>

<div class="page">
	<div class="intro">
		<h1>Panorama</h1>
		<p>Resume los daños que están en el mapa, no todos los que hay en Quito.</p>
	</div>

	{#if data.total}
		<p class="days">
			<strong class="fig">{pending}</strong>
			sin arreglo registrado, de {data.total}
			{data.total === 1 ? 'reporte' : 'reportes'}
		</p>

		<section class="stack">
			<h2>Por tipo</h2>
			<ul class="tally">
				{#each data.kinds as { kind, total, states } (kind)}
					<li>
						<a href="/?tipo={kind}&estado=todos">{KINDS[kind as Kind].short}</a>
						<span class="fig">{total}</span>
						<span class="tally-bar" aria-hidden="true">
							{#each Object.entries(states) as [state, count] (state)}
								{#if count}
									<span data-state={state} style:flex-grow={count}></span>
								{/if}
							{/each}
							<span class="tally-rest" style:flex-grow={data.kinds[0].total - total}></span>
						</span>
						<span class="help">{parts(states)}</span>
					</li>
				{/each}
			</ul>
		</section>

		{#if data.oldest.length}
			<section class="stack">
				<h2>Llevan más tiempo sin arreglo registrado</h2>
				<ul class="reports">
					{#each data.oldest as report (report.id)}<li><ReportRow {report} /></li>{/each}
				</ul>
			</section>
		{/if}

		<section class="stack">
			<h2>Cómo se verificaron</h2>
			<dl class="facts">
				{#each verifications as [value, label] (value)}
					<div>
						<dt>{label}</dt>
						<dd class="fig">{data.verifications[value]}</dd>
					</div>
				{/each}
			</dl>
			<p class="help">
				<a href="/acerca#verificacion">Qué significa cada una</a>
			</p>
		</section>

		<section class="stack">
			<h2>Cuánto tardan los arreglos</h2>
			{#if data.typicalDays !== null}
				<p>
					La mitad de los {data.states.arreglado} arreglos registrados tardó
					{data.typicalDays === 0 ? 'menos de un día' : `${formatDays(data.typicalDays)} o menos`}.
				</p>
				<p class="help">
					El tiempo real puede ser mayor: aquí no cuentan los daños que siguen sin arreglo.
				</p>
			{:else}
				<p>
					Todavía no hay suficientes datos. Lo mostraremos desde 5 arreglos registrados; hay
					{data.states.arreglado}.
				</p>
			{/if}
		</section>
	{:else}
		<div class="empty">
			<p>Todavía no hay daños publicados.</p>
			<a class="btn" href="/reportar">Reportar un daño</a>
		</div>
	{/if}
</div>
