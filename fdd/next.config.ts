import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/legal-policies": ["./content/legal/**/*"],
    "/faq": ["./content/faq/faq.md"],
  },
  images: {
    // Serve local assets and CDN photos directly, including on Vercel.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cbu01.alicdn.com",
        pathname: "/img/ibank/**",
      },
      {
        protocol: "https",
        hostname: "image.watchmesparkleandshine.com",
        pathname: "/*/*.webp",
        search: "",
      },
      {
        protocol: "https",
        hostname: "images.watchmesparkleandshine.com",
        pathname: "/products/**",
      },
      {
        protocol: "https",
        hostname: "utfs.io",
        pathname: "/f/**",
      },
      {
        protocol: "https",
        hostname: "**.ufs.sh",
        pathname: "/f/**",
      },
      {
        protocol: "https",
        hostname: "cf.cjdropshipping.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "oss-cf.cjdropshipping.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.aliyuncs.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
