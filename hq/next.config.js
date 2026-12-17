import path from 'node:path';

const headers = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];
// the repository root, because publishing reuses the storefront's own validation in ../lib
const root = path.join(import.meta.dirname, '..');
// shortcut: photos pass through a server action; Vercel limits a request to 4.5 MB, so switch to direct Blob uploads before hosting HQ there
const experimental = { serverActions: { bodySizeLimit: '60mb' }, proxyClientMaxBodySize: '60mb' };
export default { poweredByHeader: false, experimental, turbopack: { root }, outputFileTracingRoot: root, headers: async () => [{ source: '/:path*', headers }] };
