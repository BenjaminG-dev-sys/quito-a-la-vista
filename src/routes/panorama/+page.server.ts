import { env } from 'cloudflare:workers';
import { listPublic, summarize } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => summarize(await listPublic(env.DB));
