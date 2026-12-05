/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workaround: build with OPTIMISTIC_ROUTING=0 to disable optimistic routing.
  experimental: { optimisticRouting: process.env.OPTIMISTIC_ROUTING !== "0" },
};

export default nextConfig;
