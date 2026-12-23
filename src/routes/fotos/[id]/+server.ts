import { env } from 'cloudflare:workers';
import { publicPhotoResponse } from '#lib/server/photos.ts';
import { publicPhotoKey } from '#lib/server/reports.ts';

export const GET = async ({ params }) =>
	publicPhotoResponse(env.PHOTOS, await publicPhotoKey(env.DB, Number(params.id)));
