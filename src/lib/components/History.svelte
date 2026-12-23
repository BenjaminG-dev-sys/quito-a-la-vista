<script lang="ts">
	import { formatDate, type HistoryEvent } from '#lib/reports.ts';

	let { events, featuredPhoto }: { events: HistoryEvent[]; featuredPhoto?: number } = $props();

	function describe(event: HistoryEvent) {
		switch (event.kind) {
			case 'reportado':
				return event.source ? 'Lo informó la prensa' : 'Una persona lo reportó';
			case 'publicado':
				return 'Se publicó en el mapa';
			case 'confirmado':
				return event.count === 1
					? 'Una persona confirmó que seguía ahí'
					: `${event.count} personas confirmaron que seguía ahí`;
			case 'arreglado':
				return 'Se registró el arreglo';
			case 'reabierto':
				return 'El daño volvió y se reabrió';
			case 'foto':
				return 'Llegó una foto del arreglo';
		}
	}
</script>

<ol class="history">
	{#each events as event, index (index)}
		<li data-kind={event.kind}>
			<strong>{describe(event)}</strong>
			<span class="help">
				{formatDate(event.at)}{#if 'source' in event && event.source}, según
					<a href={event.source.url} rel="noopener">{event.source.name}</a>{/if}
			</span>
			{#if event.kind === 'foto' && event.photoId !== featuredPhoto}
				<img
					class="photo"
					src="/fotos/arreglo/{event.photoId}"
					alt="Arreglo registrado el {formatDate(event.at)}"
					loading="lazy"
				/>
			{/if}
		</li>
	{/each}
</ol>
