import type { NextConfig } from 'next';

const backend = (process.env.BACKEND_URL ?? 'http://127.0.0.1:8000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  // Compression would hold back the live evidence stream until it is complete.
  compress: false,
  devIndicators: false,
  turbopack: { root: __dirname },
  experimental: {
    // An investigation can take longer than the default 30 seconds.
    proxyTimeout: 180_000,
  },
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
