/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["lucide-react"]
  },
  // Allow cross-origin requests from local network
  allowedDevOrigins: [
    "http://10.10.10.1:3000",
    "http://10.148.0.2:3000",
    "http://localhost:3000",
  ],
};

export default nextConfig;
