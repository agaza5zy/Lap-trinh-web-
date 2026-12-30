import { defineConfig } from '@playwright/test'
import fs from 'node:fs'
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 8000 },
  use: {
    baseURL: 'http://localhost:5174',
    browserName: process.env.PW_BROWSER || 'chromium',
    channel:
      !process.env.PW_BROWSER &&
      fs.existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')
        ? 'msedge'
        : undefined,
    headless: true,
  },
})
