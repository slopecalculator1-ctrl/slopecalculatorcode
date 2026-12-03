import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: './tests/e2e',
	timeout: 60000,
	expect: { timeout: 10000 },
	retries: 0,
	// Low-memory VM: run tests serially.
	workers: 1,
	use: {
		baseURL: 'http://localhost:4321',
		trace: 'retain-on-failure',
	},
	webServer: {
		command: 'npm run preview -- --port 4321 --host 127.0.0.1',
		url: 'http://localhost:4321',
		reuseExistingServer: true,
		timeout: 60000,
	},
});
