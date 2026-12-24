// La carpeta lleva el punto en clave: con ".txt", Cloudflare leería este código como texto.
import { env } from 'cloudflare:workers';

export function GET({ url }) {
	const rules = env.IS_STAGING
		? 'Disallow: /'
		: `Disallow: /revisar\nDisallow: /api/\n\nSitemap: ${url.origin}/sitemap.xml`;
	return new Response(`User-agent: *\n${rules}\n`, {
		headers: { 'content-type': 'text/plain; charset=utf-8' }
	});
}
