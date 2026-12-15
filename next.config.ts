import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security-headers";

const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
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
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  async headers() {
    const isProdHttps =
      process.env.NODE_ENV === "production" &&
      (process.env.VERCEL === "1" ||
        process.env.CF_PAGES === "1" ||
        process.env.FORCE_HTTPS === "true");

    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({ isHttps: isProdHttps }),
      },
      {
        source: "/uploads/:path*.pdf",
        headers: buildSecurityHeaders({ isHttps: isProdHttps, isUploadedPdf: true }),
      },
    ];
  },
};

export default nextConfig;
