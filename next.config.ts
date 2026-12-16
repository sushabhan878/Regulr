import type { NextConfig } from 'next';

/**
 * Content-Security-Policy.
 *
 * `script-src` has to allow inline and eval: Next's App Router emits inline
 * bootstrap scripts, and a nonce would mean rendering every page dynamically,
 * which would throw away the caching the guest menu depends on. So this is not
 * an XSS defence - React's escaping is, and nothing here renders raw HTML.
 *
 * What it does buy is worth having and costs nothing:
 *   - `object-src 'none'` kills plugin and embedded-file vectors outright.
 *   - `base-uri 'self'` stops an injected <base> rewriting every relative URL.
 *   - `frame-ancestors 'self'` is the header-level clickjacking rule that
 *     actually applies in modern browsers (X-Frame-Options is the legacy one).
 *   - `form-action` means a planted form cannot post the page's fields
 *     somewhere else.
 *   - the `img-src` and `connect-src` lists mean a successful injection still
 *     cannot load or beacon to an arbitrary host.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com",
  "font-src 'self' data:",
  // Cloudinary is the direct-upload target; the file never passes through us.
  "connect-src 'self' https://api.cloudinary.com",
  // A website template may embed one Google Maps frame. Without this,
  // `frame-src` falls back to default-src 'self' and the map is blocked.
  // Narrow on purpose: the only URL an owner can save is a Google Maps embed
  // (see lib/validation.ts), and this is the header that makes that stick even
  // if that check were ever loosened.
  //
  // The dashboard's Games and Appearance screens frame the guest app in a
  // phone. On a platform deployment that is a sibling subdomain
  // (admin-x.example.com framing menu-x.example.com), so the platform's own
  // subdomains are allowed here too - the other half of frame-ancestors below.
  process.env.PLATFORM_DOMAIN
    ? `frame-src 'self' https://www.google.com https://maps.google.com https://*.${process.env.PLATFORM_DOMAIN.replace(/^\.+/, '')}`
    : "frame-src 'self' https://www.google.com https://maps.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // The dashboard's Games page shows the guest app in a phone frame. With one
  // restaurant both are on one origin; on a platform deployment they are
  // sibling subdomains (admin-x.example.com framing menu-x.example.com), so
  // the platform's own subdomains may frame each other - and nothing else.
  process.env.PLATFORM_DOMAIN
    ? `frame-ancestors 'self' https://*.${process.env.PLATFORM_DOMAIN.replace(/^\.+/, '')}`
    : "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  // The dashboard and the guest app share nothing cross-window, so isolate
  // them from anything that opens them.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  reactStrictMode: true,
  poweredByHeader: false,
  // Resolve metadata with the page instead of streaming it in afterwards.
  //
  // Streamed metadata puts a Suspense boundary in every navigation. When it
  // resolves, React's 300 ms reveal throttle starts again, so a dashboard
  // screen whose data took longer than that sat on its skeleton for another
  // ~300 ms after the data had arrived. The metadata here is one cached
  // restaurant read the page needs anyway, so there is nothing to gain from
  // streaming it. (`/.*/` is Next's documented switch for turning it off.)
  htmlLimitedBots: /.*/,
  images: {
    formats: ['image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      {
        source: '/admin/set-password',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
