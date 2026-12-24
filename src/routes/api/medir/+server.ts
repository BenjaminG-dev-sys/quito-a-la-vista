import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { parseMeasure, recordMeasure } from '#lib/server/monitor.ts';

const MAX_LENGTH = 2000;

export async function POST({ request }) {
	const text = await request.text();
	let input: unknown;
	try {
		input = text.length <= MAX_LENGTH ? JSON.parse(text) : null;
	} catch {
		input = null;
	}
	const measure = parseMeasure(input);
	if (!measure) error(400, 'Esa medida no existe.');
	await recordMeasure(env.DB, measure);
	return new Response(null, { status: 204 });
}
