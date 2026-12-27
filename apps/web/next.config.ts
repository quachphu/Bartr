import type { NextConfig } from 'next';

const securityHeaders = [
  // Other sites cannot show ours inside a frame and trick people into clicking.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // The website never needs these. Students use the camera in the app.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@bartr/design-tokens'],
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
};

export default nextConfig;
