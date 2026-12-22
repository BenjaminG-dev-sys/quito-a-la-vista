import { defineConfig, devices } from '@playwright/test';

const port = 4180;

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	forbidOnly: !!process.env.CI,
	use: { baseURL: `http://localhost:${port}`, ...devices['Pixel 7'] },
	webServer: {
		command: 'node build',
		port,
		env: {
			PORT: String(port),
			ORIGIN: `http://localhost:${port}`,
			// Puerto sin servicio: estas pruebas comprueban el sitio cuando la base de datos no responde.
			DATABASE_URL: 'postgres://nadie@127.0.0.1:1/nada'
		}
	}
});
