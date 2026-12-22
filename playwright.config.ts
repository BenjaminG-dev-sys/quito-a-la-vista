import { defineConfig, devices } from '@playwright/test';

const port = 4180;
const state = '.e2e-state';

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	workers: 1,
	timeout: 45_000,
	use: {
		...devices['Pixel 7'],
		baseURL: `http://localhost:${port}`,
		trace: 'retain-on-failure'
	},
	webServer: {
		command: [
			`node -e "require('fs').rmSync('${state}',{recursive:true,force:true})"`,
			`wrangler d1 migrations apply DB --local --persist-to ${state}`,
			`vite preview --port ${port}`
		].join(' && '),
		url: `http://localhost:${port}/salud`,
		env: { LOCAL_STATE: state, CI: 'true', WRANGLER_SEND_METRICS: 'false' }
	}
});
