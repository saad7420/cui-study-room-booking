/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // pino must run as a normal Node module, not be bundled by webpack
  experimental: { serverComponentsExternalPackages: ['pino'] },
};
export default nextConfig;
