import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'node:path'

const page = (p: string) => resolve(import.meta.dirname, p, 'index.html')

// Four real pages, so every address works on a plain static host with no rewrites.
export default defineConfig({
  plugins: [svelte()],
  appType: 'mpa',
  resolve: { alias: { '@rails/activestorage': resolve(import.meta.dirname, 'src/app/activestorage-stub.ts') } },
  build: {
    target: 'es2022',
    rollupOptions: { input: { home: page('.'), create: page('create'), h: page('h'), combine: page('combine'), next: page('next') } },
  },
})
