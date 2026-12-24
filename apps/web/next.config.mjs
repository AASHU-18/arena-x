/** @type {import('next').NextConfig} */
const nextConfig = {
  // Data is fetched in the browser at runtime, so the build never
  // depends on the API being up.
  reactStrictMode: true,
};

export default nextConfig;
