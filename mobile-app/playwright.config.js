import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './scene',
    testMatch: '**/*.uat.spec.js',
    use: {
        baseURL: 'http://localhost:8081',
        headless: true,
    },
});