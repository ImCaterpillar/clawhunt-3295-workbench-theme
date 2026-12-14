import {defineConfig} from '@playwright/test';

const port = Number(process.env.THEME_TEST_PORT ?? 43295);
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir:'./tests', testMatch:'*.spec.ts', timeout:45000, workers:1,
  use:{baseURL, locale:'zh-CN', viewport:{width:1180,height:770},
    launchOptions:process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {}},
  webServer:{command:`pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`, url:baseURL, reuseExistingServer:false},
});
