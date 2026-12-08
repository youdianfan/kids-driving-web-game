/**
 * Resolve root-relative public asset URLs (e.g. "/models/...", "/audio/...", "/hdri/...")
 * so they work seamlessly both at root ("/") and on GitHub Pages subpaths ("/<repo>/").
 */
export function resolvePublicUrl(url: string): string {
  if (!url || /^(https?:|data:|blob:)/i.test(url)) return url;
  if (url.startsWith('/')) {
    const base =
      (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || './';
    if (base === '/') return url;
    if (base === './') return `.${url}`;
    return `${base.replace(/\/$/, '')}${url}`;
  }
  return url;
}
