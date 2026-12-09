// Live (real Supabase) products — client-side helper shared by Home, Explore,
// Marketplace, product detail, cart, checkout, wishlist and shop pages.
// The seed catalogue in src/data/seed.ts is the demo catalogue; this fetches the
// real approved products from GET /api/products and merges them in front of it.
// Nothing here is hardcoded: no product, shop or price is baked in.
import type { Product } from '@/lib/types';
import { APPROVED } from '@/data/seed';

let cached: Product[] | null = null;
let inflight: Promise<Product[]> | null = null;

/** Fetch real approved products once per page load; failures degrade to []. */
export function fetchLiveProducts(): Promise<Product[]> {
  if (cached) return Promise.resolve(cached);
  if (inflight) return inflight;
  inflight = fetch('/api/products?limit=50')
    .then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json().catch(() => null);
      cached = Array.isArray(data?.products) ? (data.products as Product[]) : [];
      return cached;
    })
    .catch(() => [])
    .finally(() => { inflight = null; });
  return inflight;
}

/** Fetch one real product by its DB id (used by the product detail page). */
export async function fetchLiveProduct(id: string): Promise<Product | null> {
  const hit = (cached || []).find((p) => p.id === id);
  if (hit) return hit;
  try {
    const r = await fetch(`/api/products?id=${encodeURIComponent(id)}`);
    if (!r.ok) return null;
    const data = await r.json().catch(() => null);
    const p = data?.product as Product | undefined;
    if (p) { cached = [...(cached || []), p]; return p; }
    return null;
  } catch { return null; }
}

/** Real products first, then the seed catalogue, de-duplicated by id. */
export function mergeProducts(live: Product[], seed: Product[] = APPROVED): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of [...live, ...seed]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

/** Resolve a cart/wishlist/detail id against seed first, then live products. */
export function resolveProduct(id: string, live: Product[]): Product | undefined {
  return APPROVED.find((p) => p.id === id) || live.find((p) => p.id === id);
}
