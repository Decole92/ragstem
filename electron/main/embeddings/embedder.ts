import path from 'node:path'
import { app } from 'electron'
import type { ModelProgressEvent } from '../../shared/ipc-types'

// all-MiniLM-L6-v2 running locally via transformers.js (ONNX). Document text
// never leaves this machine during indexing — only the model weights are
// downloaded once and cached under userData/models.
const MODEL_ID = 'Xenova/all-MiniLM-L6-v2'

// @huggingface/transformers is ESM-only; the main bundle is CJS. `new Function`
// keeps the dynamic import from being transpiled into a require().
const importTransformers = new Function(
  'return import("@huggingface/transformers")'
) as () => Promise<typeof import('@huggingface/transformers')>

type Extractor = (
  texts: string[],
  opts: { pooling: 'mean'; normalize: boolean }
) => Promise<{ tolist(): number[][] }>

let extractorPromise: Promise<Extractor> | null = null

export type ModelProgressListener = (event: ModelProgressEvent) => void
const listeners = new Set<ModelProgressListener>()

export function onModelProgress(listener: ModelProgressListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function emit(event: ModelProgressEvent) {
  for (const l of listeners) l(event)
}

export async function ensureEmbedder(): Promise<void> {
  await getExtractor()
}

async function getExtractor(): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      emit({ status: 'checking' })
      const { pipeline, env } = await importTransformers()
      env.cacheDir = path.join(app.getPath('userData'), 'models')
      try {
        const extractor = await pipeline('feature-extraction', MODEL_ID, {
          progress_callback: (p: unknown) => {
            const info = p as { status?: string; file?: string; progress?: number }
            if (info.status === 'progress') {
              emit({ status: 'downloading', file: info.file, progress: info.progress })
            }
          },
        })
        emit({ status: 'ready' })
        return extractor as unknown as Extractor
      } catch (err) {
        extractorPromise = null
        emit({ status: 'error', error: err instanceof Error ? err.message : String(err) })
        throw err
      }
    })()
  }
  return extractorPromise
}

const BATCH_SIZE = 16

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const extractor = await getExtractor()
  const vectors: number[][] = []
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE)
    const output = await extractor(batch, { pooling: 'mean', normalize: true })
    vectors.push(...output.tolist())
  }
  return vectors
}

export async function embedQuery(text: string): Promise<number[]> {
  const [vector] = await embedTexts([text])
  return vector
}
