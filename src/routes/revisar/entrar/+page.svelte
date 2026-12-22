<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Entrar al panel | Quito a la Vista</title></svelte:head>

<form class="page narrow" method="POST" {@attach enhance()}>
	<h1>Panel de revisión</h1>
	{#if data.isConfigured}
		<label class="field">
			Contraseña
			<input type="password" name="clave" autocomplete="current-password" required />
		</label>
		<button class="btn btn-ink" type="submit">Entrar</button>
	{:else}
		<p>Falta configurar la contraseña del panel. El README explica cómo hacerlo.</p>
	{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
</form>
