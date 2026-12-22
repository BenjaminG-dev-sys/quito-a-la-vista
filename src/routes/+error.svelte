<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>No pudimos mostrar esto | Quito a la Vista</title></svelte:head>

<div class="page">
	<h1>{page.status === 404 ? 'No encontramos esta página' : 'Algo falló'}</h1>
	<p>
		{page.status === 404
			? 'Puede que el reporte ya no sea público o que el enlace esté incompleto.'
			: 'No es culpa tuya. Intenta de nuevo en unos minutos.'}
	</p>
	<div class="row"><a class="btn btn-ink" href="/">Ver el mapa</a></div>
</div>
