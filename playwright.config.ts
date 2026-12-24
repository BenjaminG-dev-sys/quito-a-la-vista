import { defineConfig, devices } from '@playwright/test';

// Con otro puerto se pueden correr varios grupos a la vez, cada uno con su base.
const port = Number(process.env.E2E_PORT ?? 4180);
const state = `.e2e-state/${port}`;

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	workers: 1,
	timeout: 45_000,
	use: {
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'recorrido', testMatch: 'recorrido.e2e.ts', use: devices['Pixel 7'] },
		{ name: 'calidad', testMatch: 'calidad.e2e.ts', use: devices['Pixel 7'] },
		...['iPhone 15', 'iPad (gen 11)', 'Desktop Firefox', 'Desktop Chrome', 'Desktop Safari'].map(
			(name) => ({ name, testMatch: 'dispositivos.e2e.ts', use: devices[name] })
		)
	],
	webServer: {
		command: [
			`node -e "require('fs').rmSync('${state}',{recursive:true,force:true})"`,
			`wrangler d1 migrations apply DB --local --persist-to ${state}`,
			`vite preview --port ${port} --bypass-lock`
		].join(' && '),
		url: `http://localhost:${port}/salud`,
		env: { LOCAL_STATE: state, CI: 'true', WRANGLER_SEND_METRICS: 'false' }
	}
});
