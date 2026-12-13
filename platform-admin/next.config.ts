import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The console holds the keys to every restaurant, so it is locked down hard:
 * never framed, never indexed, no referrer leaving it.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // This folder sits inside the restaurant app's repository. Trace files from
  // here, not from the parent that also has a package-lock.json.
  outputFileTracingRoot: path.join(__dirname),
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ];
  },
};

export default nextConfig;
