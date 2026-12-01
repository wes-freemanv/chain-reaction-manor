// Links between screens. Dev URLs use the query string (?level=<id>, ?freestyle …); hosted
// builds only keep the hash (#<id>, #freestyle …), so a page with no query links by hash.
export type Route = 'levels' | 'freestyle' | 'editor' | { level: string };

export function routeHref(route: Route): string {
  const name = typeof route === 'string' ? route : route.level;
  if (!location.search) return `#${encodeURIComponent(name)}`;
  return typeof route === 'string' ? `?${route}` : `?level=${encodeURIComponent(route.level)}`;
}
