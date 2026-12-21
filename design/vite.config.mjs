import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: process.env.OUT_DIR || 'dist-design', emptyOutDir: true, assetsInlineLimit: 100000000, cssCodeSplit: false, modulePreload: false },
})
