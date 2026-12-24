<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDate } from '#lib/reports.ts';
	import { VITALS } from '#lib/vitals.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const visits = $derived(data.visits.reduce((sum, { total }) => sum + total, 0));
</script>

<svelte:head><title>Estado del sitio | Quito a la Vista</title></svelte:head>

<div class="page">
	<div>
		<a href="/revisar">Volver al panel</a>
		<h1>Estado del sitio</h1>
		<p class="help">Últimos {data.days} días. Son totales: no dicen quién visitó.</p>
	</div>

	<section class="stack">
		<h2>Errores</h2>
		{#each data.errors as item (item.fingerprint)}
			<form class="notice" method="POST" {@attach enhance()}>
				<p class="wrap"><strong>{item.message}</strong></p>
				<p class="help">
					{item.origin === 'servidor' ? 'En el servidor' : 'En un navegador'}, en {item.route}.
					{item.count === 1 ? 'Una vez' : `${item.count} veces`}, la última el
					{formatDate(item.last_seen)}.
				</p>
				<input type="hidden" name="error" value={item.fingerprint} />
				<button class="btn" type="submit">Ya está resuelto</button>
			</form>
		{:else}
			<p>No hay errores registrados.</p>
		{/each}
	</section>

	<section class="stack">
		<h2>Páginas abiertas: {visits}</h2>
		{#if visits}
			<dl class="facts">
				{#each data.visits as { page, total } (page)}
					<div>
						<dt>{page}</dt>
						<dd class="fig">{total}</dd>
					</div>
				{/each}
			</dl>
		{:else}
			<p>Todavía no hay visitas contadas.</p>
		{/if}
	</section>

	<section class="stack">
		<h2>Velocidad</h2>
		<dl class="facts">
			{#each data.vitals as { vital, good, samples } (vital)}
				<div>
					<dt>{VITALS[vital].label}</dt>
					<dd>{good === null ? 'Sin datos' : `${good}% buena, de ${samples}`}</dd>
				</div>
			{/each}
		</dl>
		<p class="help">El objetivo es que al menos el 75% de las mediciones sea buena.</p>
	</section>
</div>
