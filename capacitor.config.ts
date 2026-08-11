import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.stockscout.research",
  appName: "StockScout",
  // Same static export the Electron shell loads.
  webDir: "out",
  backgroundColor: "#07070a",
  android: {
    backgroundColor: "#07070a",
    // The WebView only ever renders StockScout's own UI — Adobe Stock is
    // handed off to a real browser app — so no zoom and no mixed content.
    zoomEnabled: false,
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 500,
      launchAutoHide: true,
      backgroundColor: "#07070a",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
      splashFullScreen: false,
      splashImmersive: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#07070a",
    },
  },
};

export default config;
