import * as cheerio from 'cheerio'
import { createDocumentRecord, failDocument, indexDocument } from './pipeline'

const MAX_DEEP_SCAN_PAGES = 20
const FETCH_TIMEOUT_MS = 30_000

interface FetchedPage {
  url: string
  title: string
  text: string
}

async function fetchPage(url: string): Promise<{ page: FetchedPage; links: string[] }> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'user-agent': 'RAGStem/0.1 (local knowledge indexer)' },
    redirect: 'follow',
  })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`)
  }
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
    throw new Error(`Unsupported content type "${contentType}" at ${url}`)
  }
  const html = await response.text()
  const $ = cheerio.load(html)
  $('script, style, noscript, nav, footer, header, iframe, svg').remove()
  const title = $('title').first().text().trim() || url
  const text = $('body').text().replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim()

  const base = new URL(url)
  const links: string[] = []
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')
    if (!href) return
    try {
      const resolved = new URL(href, base)
      resolved.hash = ''
      // Deep Scan stays on the same host — never wander off-site.
      if (resolved.origin === base.origin && resolved.href !== base.href) {
        links.push(resolved.href)
      }
    } catch {
      /* ignore malformed hrefs */
    }
  })

  return { page: { url, title, text }, links }
}

async function ingestFetchedPage(page: FetchedPage): Promise<void> {
  const documentId = createDocumentRecord(page.title, 'web', page.url)
  try {
    await indexDocument(documentId, [{ page: null, text: page.text }], page.text.length)
  } catch (err) {
    failDocument(documentId, err instanceof Error ? err.message : String(err))
  }
}

/** Crawl a URL (and optionally its same-origin subpages, depth 1) into the local index. */
export async function crawl(url: string, deepScan: boolean): Promise<void> {
  const parsed = new URL(url)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http(s) URLs are supported.')
  }

  const { page, links } = await fetchPage(parsed.href)
  await ingestFetchedPage(page)

  if (!deepScan) return

  const seen = new Set<string>([parsed.href])
  const queue = links.filter((l) => !seen.has(l) && seen.add(l)).slice(0, MAX_DEEP_SCAN_PAGES)
  for (const link of queue) {
    try {
      const sub = await fetchPage(link)
      await ingestFetchedPage(sub.page)
    } catch {
      // Skip unreachable / non-HTML subpages silently — the primary page succeeded.
    }
  }
}
