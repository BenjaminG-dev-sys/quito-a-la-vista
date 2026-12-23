<script lang="ts">
	let { url, text }: { url: string; text: string } = $props();
	const whatsapp = $derived(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`);
	let copied = $state('');

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			copied = 'Enlace copiado.';
		} catch {
			copied = `Copia este enlace: ${url}`;
		}
	}
</script>

<div class="row">
	<a class="btn" href={whatsapp} target="_blank" rel="noopener">WhatsApp</a>
	<button class="btn" type="button" onclick={copy}>Copiar enlace</button>
</div>
<p class="help wrap" role="status">{copied}</p>
