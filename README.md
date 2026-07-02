# RAGStem — Local Semantic Knowledge Studio

A commercial B2B Electron desktop app for accounting/CPA professionals. Index private
financial documents, tax manuals, pasted text, and web pages into a **fully local**
vector knowledge base, then query it through a privacy-preserving cloud LLM with
verifiable inline citations.

## Architecture

| Layer | Technology | Where it runs |
|---|---|---|
| UI | React 18 + Tailwind (dark charcoal/slate, navy actions, mint status) | Sandboxed renderer |
| Runtime | Electron main process (Node.js) | Local |
| Structured store | `better-sqlite3` — settings, documents, chunk text, chat history, license cache | `userData/ragstem.db` |
| Vector store | `@lancedb/lancedb` — embedded, in-process, no external engine | `userData/lancedb/` |
| Embeddings | `Xenova/all-MiniLM-L6-v2` via `@huggingface/transformers` (ONNX) — **documents never leave the machine during indexing** | `userData/models/` |
| LLM | Anthropic Claude via `@anthropic-ai/sdk`, user-supplied key encrypted with OS keychain (`safeStorage`) | Cloud (retrieved snippets + question only) |

### Privacy pipeline
- Parsing, chunking, and embedding are 100% local.
- At query time only the top-K retrieved snippets and the question are sent to the LLM.
- No metadata / identity fields are attached to API requests; Anthropic API data is not
  used for training by default.
- Rolling background summarization condenses old chat turns to protect the token budget.

### Precision slider note
The "Accuracy & Interpretation Precision" slider maps to the `temperature` parameter on
models that accept it (Claude Sonnet 4.6 / Opus 4.6 / Haiku 4.5). Newer models
(Opus 4.7+, Sonnet 5) reject `temperature`, so there the slider is applied as an explicit
strictness instruction in the system prompt (`electron/main/rag/prompt.ts`).

### IPC security
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- The renderer talks only through the allowlisted, typed bridge in
  `electron/preload/index.ts` (`window.ragstem`).
- Native modules are marked as rollup externals (`vite.config.ts`) and unpacked from asar
  (`electron-builder.yml`); `better-sqlite3` is rebuilt for Electron's ABI via
  `npm run rebuild:native`.

### Licensing
Login-free activation: a license key is verified against a pluggable backend
(`electron/main/license/`). Development uses `MockLicenseVerifier` — any key shaped like
`XXXX-XXXX-XXXX` activates (e.g. `TEST-1234-ABCD`); `0000-0000-0000` simulates a rejected
subscription. Point `RAGSTEM_LICENSE_API_URL` (or the `license_api_url` setting) at a real
Lemon Squeezy / Stripe endpoint to go live. Verified status is HMAC-signed and cached in
SQLite, re-checked every 24h, with a 72h offline grace window.

## Development

```sh
npm install          # also rebuilds better-sqlite3 for Electron (postinstall)
npm run dev          # vite + electron with HMR
npm test             # vitest unit tests (chunker, citations, prompt, license)
npm run typecheck
npm run dist         # package with electron-builder
```

Requires Node 18+ (developed on Node 22).
