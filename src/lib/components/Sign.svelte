<script lang="ts">
	import { KIND_PATHS } from '#lib/icons.ts';
	import type { Kind, State } from '#lib/reports.ts';

	let { kind, state = 'abierto' }: { kind: Kind; state?: State } = $props();
</script>

<span class="sign" data-state={state} aria-hidden="true">
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- trazos fijos de Lucide -->
		{@html KIND_PATHS[kind]}
	</svg>
</span>
