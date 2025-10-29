export const runtime = "nodejs"

type FetchDecksBody = {
  url: string
  limit?: number
}

function ensureHttpsUrl(input: string): string {
  const trimmed = input.trim()
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/*/, "")}`
  let url: URL
  try {
    url = new URL(withScheme)
  } catch {
    // Fallback: try prefixing https://www.
    url = new URL(`https://www.${withScheme.replace(/^https?:\/\//i, "")}`)
  }
  // Force https and prefer 'www' host for mtggoldfish
  url.protocol = "https:"
  if (url.hostname === "mtggoldfish.com") {
    url.hostname = "www.mtggoldfish.com"
  }
  return url.toString()
}

function isAllowedArchetypeUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr)
    return u.hostname === "www.mtggoldfish.com" && u.pathname.startsWith("/archetype/")
  } catch {
    return false
  }
}

function extractDeckIds(html: string): string[] {
  // Prefer the similar events container segment if present to reduce noise
  const marker = 'similar-events-container'
  const idx = html.indexOf(marker)
  let segment = html
  if (idx !== -1) {
    // Take a reasonable window after the marker
    segment = html.slice(idx, Math.min(html.length, idx + 120_000))
  }

  const ids = new Set<string>()
  const re = /\/(?:deck)\/(\d+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(segment)) !== null) {
    ids.add(m[1])
  }
  return Array.from(ids)
}

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
}

function stripTags(input: string): string {
  return input.replace(/<[^>]*>/g, "")
}

function extractDeckMeta(html: string): Map<string, string> {
  const marker = 'similar-events-container'
  const idx = html.indexOf(marker)
  let segment = html
  if (idx !== -1) {
    segment = html.slice(idx, Math.min(html.length, idx + 200_000))
  }
  const meta = new Map<string, string>()
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
  let m: RegExpExecArray | null
  while ((m = rowRe.exec(segment)) !== null) {
    const row = m[1]
    const idMatch = /\/deck\/(\d+)/.exec(row)
    if (!idMatch) continue
    const id = idMatch[1]
    const tdMatch = /<td[^>]*class=("|')[^"']*column-player[^"']*\1[^>]*>([\s\S]*?)<\/td>/i.exec(row)
    let inner = tdMatch ? tdMatch[2] : ""
    const linkMatch = /<a[^>]*>([\s\S]*?)<\/a>/i.exec(inner)
    let raw = linkMatch ? linkMatch[1] : inner
    let player = decodeHtml(stripTags(raw)).replace(/\s+/g, " ").trim()
    meta.set(id, player)
  }
  return meta
}

async function fetchDeckText(id: string, player?: string): Promise<{ id: string; filename: string; content: string; player: string }> {
  const url = `https://www.mtggoldfish.com/deck/download/${id}`
  const res = await fetch(url, {
    headers: {
      // Mimic a browser to avoid potential bot blocks
      "user-agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      accept: "text/plain, */*;q=0.1",
    },
    // MTGG is fast; keep a small timeout at edge via AbortController if needed
    // but Node runtime doesn't have native timeout option; keep simple here
  })
  if (!res.ok) {
    throw new Error(`Failed to download deck ${id}: ${res.status}`)
  }
  const content = await res.text()
  return { id, filename: `${id}.txt`, content, player: player ?? "" }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<FetchDecksBody>
    const inputUrl = body?.url
    const limit = typeof body?.limit === "number" && body.limit! > 0 ? Math.floor(body.limit!) : undefined

    if (!inputUrl || typeof inputUrl !== "string") {
      return Response.json({ ok: false, error: "Missing 'url' in body" }, { status: 400 })
    }

    const targetUrl = ensureHttpsUrl(inputUrl)
    if (!isAllowedArchetypeUrl(targetUrl)) {
      return Response.json(
        { ok: false, error: "Only URLs starting with www.mtggoldfish.com/archetype/ are allowed" },
        { status: 400 }
      )
    }

    const pageRes = await fetch(targetUrl, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      // credentials not needed; public pages
    })

    if (!pageRes.ok) {
      return Response.json(
        { ok: false, error: `Failed to fetch page: ${pageRes.status}` },
        { status: 502 }
      )
    }

    const html = await pageRes.text()
    const meta = extractDeckMeta(html)
    let deckIds = Array.from(meta.keys())
    if (deckIds.length === 0) {
      deckIds = extractDeckIds(html)
    }
    if (deckIds.length === 0) {
      return Response.json(
        { ok: false, error: "No deck IDs found on page (is it an archetype page?)" },
        { status: 404 }
      )
    }

    if (limit) {
      deckIds = deckIds.slice(0, limit)
    }

    // Download all decklists in parallel
    const decks = await Promise.all(deckIds.map((id) => fetchDeckText(id, meta.get(id))))

    return Response.json({ ok: true, source: targetUrl, count: decks.length, deckIds, decks })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return Response.json({ ok: false, error: message }, { status: 500 })
  }
}
