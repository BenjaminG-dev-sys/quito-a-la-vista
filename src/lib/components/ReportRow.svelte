<script lang="ts">
	import { daysOpen, KINDS, STATES, type PublicReport } from '#lib/reports.ts';
	import Sign from './Sign.svelte';

	let { report }: { report: PublicReport } = $props();
	const days = $derived(daysOpen(report));
</script>

<a class="report" href="/reporte/{report.id}">
	<Sign kind={report.kind} state={report.state} />
	<span class="report-text">
		<strong>{KINDS[report.kind].label}</strong>
		<span>{report.place || 'Sin referencia'}</span>
		{#if report.source}<span>Según {report.source.name}</span>{/if}
		{#if report.state !== 'abierto'}<span class="state">{STATES[report.state]}</span>{/if}
	</span>
	<span class="report-days">
		<span class="fig">{days}</span>
		{days === 1 ? 'día' : 'días'}
	</span>
</a>
