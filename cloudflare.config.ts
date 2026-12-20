import { defineConfig } from 'cf/config';
export default defineConfig({worker:{name:'frame-review-studio',entrypoint:'./worker.mjs',compatibilityDate:'2026-12-20'}});
