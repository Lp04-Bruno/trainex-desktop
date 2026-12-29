import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { licenses } from './scripts/licenses'

export default defineConfig({
  main: { plugins: [licenses()] },
  preload: { plugins: [licenses()] },
  renderer: {
    build: { minify: true },
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), licenses()]
  }
})
