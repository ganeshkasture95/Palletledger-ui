import { defineConfig, devices } from '@playwright/test'
import { config as loadEnv } from 'dotenv'

// Optional local convenience: read an uncommitted .env (EVAL_* demo credentials, URLs).
// Real environment variables (the evaluator's) always win: dotenv never overrides them.
loadEnv({ quiet: true })

/**
 * End-to-end tests against an already-running UI and API.
 * The evaluator starts both servers, so there is deliberately NO `webServer` block.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1, // tests share one database; serial runs keep them deterministic
  retries: 0, // report real results, no hidden flakiness
  forbidOnly: !!process.env.CI,
  reporter: [
    ['list'],
    ['json', { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || 'test-results/results.json' }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
