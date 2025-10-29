// Lightweight Scryfall client utilities for fetching card image URLs by name

export type ScryfallImageKind =
  | "small"
  | "normal"
  | "large"
  | "png"
  | "art_crop"
  | "border_crop";

const cache = new Map<string, string | null>();

function cacheKey(name: string, prefer: ScryfallImageKind | undefined) {
  return `${name.toLowerCase()}::${prefer ?? "normal"}`;
}

type ScryfallCard = {
  name: string;
  image_uris?: Partial<Record<ScryfallImageKind, string>>;
  card_faces?: Array<{
    name: string;
    image_uris?: Partial<Record<ScryfallImageKind, string>>;
  }>;
};

function pickImageUri(
  card: ScryfallCard,
  prefer: ScryfallImageKind = "normal",
  faceName?: string
): string | null {
  const order: ScryfallImageKind[] = [
    prefer,
    "normal",
    "large",
    "small",
    "png",
    "art_crop",
    "border_crop",
  ];

  const fromUris = (
    uris?: Partial<Record<ScryfallImageKind, string>>
  ): string | null => {
    if (!uris) return null;
    for (const k of order) {
      const v = uris[k];
      if (typeof v === "string" && v.length > 0) return v;
    }
    return null;
  };

  // Single-faced
  if (card.image_uris) {
    const url = fromUris(card.image_uris);
    if (url) return url;
  }

  // Double-faced or split — try to match face by name, else first
  if (Array.isArray(card.card_faces) && card.card_faces.length) {
    if (faceName) {
      const exact = card.card_faces.find(
        (f) => f.name.toLowerCase() === faceName.toLowerCase()
      );
      const exactUrl = fromUris(exact?.image_uris);
      if (exactUrl) return exactUrl;
    }
    for (const face of card.card_faces) {
      const url = fromUris(face.image_uris);
      if (url) return url;
    }
  }
  return null;
}

async function fetchJson(url: string) {
  const res = await fetch(url, {
    headers: {
      accept: "application/json",
    },
    cache: "force-cache",
    // keep it simple; Scryfall is public and fast
  });
  if (!res.ok) throw new Error(`Scryfall request failed: ${res.status}`);
  return res.json();
}

export async function fetchScryfallImageUrlByName(
  name: string,
  opts?: { prefer?: ScryfallImageKind; fuzzy?: boolean }
): Promise<string | null> {
  const prefer = opts?.prefer ?? "normal";
  const key = cacheKey(name, prefer);
  if (cache.has(key)) return cache.get(key) ?? null;

  const enc = encodeURIComponent(name);

  // Try exact first
  const endpoints = [
    `https://api.scryfall.com/cards/named?exact=${enc}`,
    `https://api.scryfall.com/cards/named?fuzzy=${enc}`,
  ];

  const useFuzzyOnly = opts?.fuzzy === true;
  const urls = useFuzzyOnly ? endpoints.slice(1) : endpoints;

  for (const url of urls) {
    try {
      const data = (await fetchJson(url)) as ScryfallCard;
      const img = pickImageUri(data, prefer, name);
      cache.set(key, img);
      if (img) return img;
    } catch {
      // try next strategy
    }
  }
  cache.set(key, null);
  return null;
}

export async function fetchScryfallImages(
  names: string[],
  opts?: { prefer?: ScryfallImageKind; concurrency?: number }
): Promise<Record<string, string | null>> {
  const prefer = opts?.prefer;
  const concurrency = Math.max(1, Math.min(10, opts?.concurrency ?? 5));

  const results: Record<string, string | null> = {};
  let i = 0;

  async function worker() {
    while (i < names.length) {
      const idx = i++;
      const n = names[idx];
      results[n] = await fetchScryfallImageUrlByName(n, { prefer });
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, names.length) },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}
