<script lang="ts">
	import { formatMeters } from '#lib/geo/distance.ts';
	import { daysOpen, KINDS, STATES, VERIFICATIONS, type PublicReport } from '#lib/reports.ts';
	import Sign from './Sign.svelte';

	let { report, meters }: { report: PublicReport; meters?: number } = $props();
	const days = $derived(daysOpen(report));
</script>

<a class="report" href="/reporte/{report.id}">
	<Sign kind={report.kind} state={report.state} />
	<span class="report-text">
		<strong>{KINDS[report.kind].label}</strong>
		<span>{report.place || 'Sin referencia'}</span>
		{#if meters !== undefined}<span>A {formatMeters(meters)}, en línea recta</span>{/if}
		<span>
			{report.verification === 'prensa' && report.source
				? `Según ${report.source.name}`
				: VERIFICATIONS[report.verification]}
		</span>
		{#if report.state !== 'abierto'}<span class="state">{STATES[report.state]}</span>{/if}
	</span>
	<span class="report-days">
		<span class="fig">{days}</span>
		{days === 1 ? 'día' : 'días'}
	</span>
</a>
