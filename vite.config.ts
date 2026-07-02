import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron/simple'

// Native / node-only modules must never be bundled into the main-process build:
// bundling breaks native .node binding resolution and ESM-only packages.
const NATIVE_EXTERNALS = [
  'electron',
  'better-sqlite3',
  '@lancedb/lancedb',
  '@huggingface/transformers',
  '@anthropic-ai/sdk',
  'apache-arrow',
  'cheerio',
  'mammoth',
  'pdf-parse',
  'onnxruntime-node',
  'sharp',
]

const isExternal = (id: string) =>
  NATIVE_EXTERNALS.some((name) => id === name || id.startsWith(`${name}/`))

// Vite 8 (rolldown) reads `build.rolldownOptions`; older Vite reads
// `build.rollupOptions`. Set both so externals are never silently dropped.
const externalBuild = (outDir: string, external: unknown) =>
  ({
    outDir,
    rollupOptions: { external },
    rolldownOptions: { external },
  }) as Record<string, unknown>

export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: 'electron/main/index.ts',
        vite: {
          build: externalBuild('dist-electron/main', isExternal),
        },
      },
      preload: {
        // Preload runs sandboxed: keep it dependency-free except the electron API.
        input: 'electron/preload/index.ts',
        vite: {
          build: externalBuild('dist-electron/preload', ['electron']),
        },
      },
    }),
  ],
  build: { outDir: 'dist' },
})
