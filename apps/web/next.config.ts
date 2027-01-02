import type { NextConfig } from 'next';

const contentRules = [
  // Other sites cannot show ours inside a frame and trick people into clicking.
  "frame-ancestors 'none'",
  // The early access form is the only thing from another company inside our pages.
  'frame-src https://docs.google.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentRules.join('; ') },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // The website never needs these. Students use the camera in the app.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@bartr/content', '@bartr/design-tokens'],
  // A resume of 4 MB and the answers around it.
  experimental: { serverActions: { bodySizeLimit: '4.5mb' } },
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
};

export default nextConfig;
