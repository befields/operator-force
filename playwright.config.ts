import { defineConfig } from '@playwright/test';

// Uses a locally installed Chrome. Set CHROME_PATH to override.
export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-output/playwright',
  use: {
    launchOptions: {
      executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
});
