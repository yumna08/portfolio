/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "israelashenafi.com",
        port: "",
        pathname: "/assets/**",
      },
    ],
  },
  allowedDevOrigins: ["192.168.8.47"],
};

export default nextConfig;

