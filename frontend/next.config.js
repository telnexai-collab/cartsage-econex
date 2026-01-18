/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Output for Cloudflare Pages compatibility
  output: 'standalone',

  // Image optimization for Cloudflare
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'arweave.net' },
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'explorer.solana.com' },
    ],
  },

  // Environment variables
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  },

  // Webpack configuration
  webpack: (config) => {
    config.externals.push('pino-pretty', 'lokijs', 'encoding')
    return config
  },

  // Production optimizations
  swcMinify: true,
  compress: true,

  // Experimental features
  experimental: {
    optimizeCss: true,
  },
}

module.exports = nextConfig
