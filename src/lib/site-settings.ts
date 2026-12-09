// Client-side helper for the public display settings (site name + support
// email only — fee internals are never exposed by /api/settings). Cached
// after the first fetch so the header/footer/contact page don't refetch.
export type PublicSettings = { site_name: string; support_email: string | null };
let cached: PublicSettings | null = null;
let inflight: Promise<PublicSettings> | null = null;
export function fetchPublicSettings(): Promise<PublicSettings> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch('/api/settings').then(r => r.json()).then(d => {
      cached = {
        site_name: typeof d?.site_name === 'string' && d.site_name ? d.site_name : 'CreateNest',
        support_email: typeof d?.support_email === 'string' && d.support_email ? d.support_email : null,
      };
      return cached;
    }).catch(() => { cached = { site_name: 'CreateNest', support_email: null }; return cached; });
  }
  return inflight;
}
