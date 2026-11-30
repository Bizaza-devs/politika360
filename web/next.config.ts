import type { NextConfig } from "next";

// Static export for GitHub Pages: https://bizaza-devs.github.io/politika360/
const basePath = process.env.NODE_ENV === "production" ? "/politika360" : "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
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
