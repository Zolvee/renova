import withPWAInit from '@ducanh2912/next-pwa';

const withPWA = withPWAInit({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  cacheOnFrontEndNav: true,
  workboxOptions: {
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    navigateFallback: '/',
    runtimeCaching: [
      {
        urlPattern: /^https?.*/,
        handler: 'NetworkFirst',
        options: {
          cacheName: 'http-cache',
          expiration: {
            maxEntries: 200,
            maxAgeSeconds: 24 * 60 * 60,
          },
        },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  transpilePackages: [
    '@renova/ui',
    '@renova/form-camera',
  ],
  reactStrictMode: true,

  // ▼ CRITICAL SECURITY FIX FOR 403 ERRORS ▼
  experimental: {
    serverActions: {
      externalDir: true,
      allowedOrigins: ['localhost:3000'],
    },
  },
  // ▲ END FIX ▲

  env: {
    NEXT_PUBLIC_APP_ENV:
      process.env.APP_ENV || 'development',
  },
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
};

export default withPWA(nextConfig);
