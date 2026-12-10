/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Les devoirs peuvent avoir un fichier joint (5 Mo) et les remises des élèves (10 Mo) : on relève la limite des Server Actions.
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
};
export default nextConfig;
