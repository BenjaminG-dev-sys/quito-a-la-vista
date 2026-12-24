import { env } from 'cloudflare:workers';
import { listPublic } from '#lib/server/reports.ts';

const PAGES = ['/', '/panorama', '/reportar', '/acerca', '/privacidad', '/terminos'];

export async function GET({ url }) {
	const reports = await listPublic(env.DB);
	const entries = [
		...PAGES.map((path) => `<url><loc>${url.origin}${path}</loc></url>`),
		...reports.map(({ id, lastSeenAt, fixedAt }) => {
			const changed = new Date(Math.max(lastSeenAt, fixedAt ?? 0) * 1000)
				.toISOString()
				.slice(0, 10);
			return `<url><loc>${url.origin}/reporte/${id}</loc><lastmod>${changed}</lastmod></url>`;
		})
	];
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`,
		{ headers: { 'content-type': 'application/xml', 'cache-control': 'public, max-age=3600' } }
	);
}
