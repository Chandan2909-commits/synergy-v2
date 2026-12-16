/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ['@synergy/types', '@synergy/shared', '@synergy/validation'],
  experimental: {
    serverComponentsExternalPackages: [
      'playwright',
      'playwright-core',
      '@prisma/client',
      'prisma',
      '@resvg/resvg-js',
    ],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [
        ...(config.externals || []),
        'playwright',
        'playwright-core',
        '@prisma/client',
        'prisma',
        '@resvg/resvg-js',
      ];
    }
    return config;
  },
};

export default nextConfig;

