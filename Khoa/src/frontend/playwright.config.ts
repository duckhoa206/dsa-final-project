// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 20/12/2026
// Nội dung: Kiểm thử frontend đồ án đặt vé

import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  outputDir: process.env.DSA_TEST_OUTPUT,
  use: {
    baseURL: process.env.DSA_TEST_URL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
})
