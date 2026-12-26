/** What the page may do. Everything comes from its own host, except the game server at `server`. */
export function securityHeaders(server: string | null): Readonly<Record<string, string>> {
  const lines = server ? ` ${server} ${server.replace(/^http/, 'ws')}` : '';
  const policy = {
    'default-src': "'none'",
    'script-src': "'self'",
    'worker-src': "'self'",
    'style-src': "'self'",
    'font-src': "'self'",
    // Pictures inside the models, and the empty icon of the page.
    'img-src': "'self' data: blob:",
    'connect-src': `'self' blob:${lines}`,
    'base-uri': "'none'",
    'form-action': "'none'",
    'frame-ancestors': "'none'",
  };
  return {
    'Content-Security-Policy': Object.entries(policy).map(([what, from]) => `${what} ${from}`).join('; '),
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    // Search engines stay away until the owner announces the game (D-11). Without robots.txt, so that they can read this.
    'X-Robots-Tag': 'noindex, nofollow',
  };
}

/** For Cloudflare. All other files, such as index.html and version.json, are asked for again every time by default. */
export function headersFile(server: string | null): string {
  const block = (path: string, headers: Readonly<Record<string, string>>) => [path, ...Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`)].join('\n');
  return `${block('/*', securityHeaders(server))}\n\n${block('/assets/*', { 'Cache-Control': 'public, max-age=31536000, immutable' })}\n`;
}
