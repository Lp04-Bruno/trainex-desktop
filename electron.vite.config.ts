import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { licenses } from './scripts/licenses'

export default defineConfig({
  main: { plugins: [licenses()] },
  preload: { plugins: [licenses()] },
  renderer: {
    build: {
      minify: true,
      rollupOptions: { input: ['src/renderer/index.html', 'src/renderer/glance.html'] }
    },
    plugins: [react(), licenses()]
  }
})
