import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests/e2e', timeout:60000, workers:1,
  use:{baseURL:'http://127.0.0.1:5174', browserName:'chromium',
    launchOptions: process.platform === 'darwin' ? {executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'} : {},
    trace:process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer:{command:'npm run build && npx vite preview apps/web --host 127.0.0.1 --port 5174 --strictPort',url:'http://127.0.0.1:5174',reuseExistingServer:false,timeout:60000},
});
