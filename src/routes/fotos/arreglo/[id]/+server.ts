import { env } from 'cloudflare:workers';
import { publicPhotoResponse } from '#lib/server/photos.ts';
import { publicFixPhotoKey } from '#lib/server/repairs.ts';

export const GET = async ({ params }) =>
	publicPhotoResponse(env.PHOTOS, await publicFixPhotoKey(env.DB, Number(params.id)));
