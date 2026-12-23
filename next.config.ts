import type { NextConfig } from "next";

// STATIC_EXPORT=1 next build → plain HTML/CSS/JS in ./out for any static host
// (Netlify, Cloudflare Pages, GitHub Pages, S3…). Every page is static either way.
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export" as const, images: { unoptimized: true } } : {}),
  poweredByHeader: false,
  // Both designs share one address: /links/ is a folder in each of them.
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
