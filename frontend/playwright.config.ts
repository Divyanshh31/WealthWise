import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./e2e',timeout:60000,use:{baseURL:'http://127.0.0.1:8081',channel:'chrome',reducedMotion:'reduce',viewport:{width:1400,height:900}},workers:1});
