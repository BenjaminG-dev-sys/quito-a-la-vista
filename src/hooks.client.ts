import type { HandleClientError } from '@sveltejs/kit/hooks';
import { reportError } from '#lib/measure.ts';

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind !== 'unknown') return;
	console.error(error);
	reportError(error);
};

addEventListener('error', ({ error }) => {
	if (error) reportError(error);
});
addEventListener('unhandledrejection', ({ reason }: PromiseRejectionEvent) => reportError(reason));
