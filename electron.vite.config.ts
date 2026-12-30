import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { licenses } from './scripts/licenses'

export default defineConfig({
  main: { plugins: [licenses()] },
  preload: { plugins: [licenses()] },
  renderer: {
    build: { minify: true },
    plugins: [react(), licenses()]
  }
})
