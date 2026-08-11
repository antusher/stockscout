import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: produces `out/`, which is what both the Electron shell
  // (main.js -> out/index.html) and the Capacitor Android app load.
  output: "export",

  // Assets are referenced relatively so the same `out/` works from Electron's
  // file:// origin as well as Capacitor's https://localhost WebView origin.
  assetPrefix: ".",

  // next/image's optimizer needs a server; there isn't one in an exported app.
  images: { unoptimized: true },
};

export default nextConfig;
