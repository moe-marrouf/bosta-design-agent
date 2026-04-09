/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow streaming responses
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000'],
    },
  },
};

export default nextConfig;
