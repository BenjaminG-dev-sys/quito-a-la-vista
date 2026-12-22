import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

const tiles = 'https://tiles.openfreemap.org';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: { runes: true },
			adapter: adapter({
				platformProxy: {
					persist: process.env.LOCAL_STATE ? { path: process.env.LOCAL_STATE } : true
				}
			}),
			csp: {
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:', tiles],
					'connect-src': ['self', tiles],
					'worker-src': ['self', 'blob:'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	server: { port: 6767, strictPort: true },
	preview: { port: 6767, strictPort: true },
	test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] }
});
