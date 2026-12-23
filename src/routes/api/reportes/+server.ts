import { env } from 'cloudflare:workers';
import { json } from '@sveltejs/kit';
import { readFilter } from '#lib/server/filter.ts';
import { listPublic } from '#lib/server/reports.ts';

/** Lista completa para ordenar por distancia en el dispositivo, sin recibir su ubicación. */
export const GET = async ({ url }) => json(await listPublic(env.DB, readFilter(url)));
