"use client";

/**
 * Thin bridge between the UI and the Android layer.
 *
 * Every function here degrades gracefully: on the web (`npm run dev`) and
 * inside the Electron shell there is no Capacitor runtime, so these fall back
 * to plain browser APIs. That keeps a single page.tsx working on all three
 * targets.
 */

import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { Clipboard } from "@capacitor/clipboard";

/* ─────────────────────────── Custom Android plugin ────────────────────────── */

export interface BrowserApp {
  packageName: string;
  label: string;
  /** True for whichever browser Android currently treats as the system default. */
  isDefault: boolean;
}

export interface OpenResult {
  opened: boolean;
  /** The package the URL actually went to, or null if the system chose. */
  usedPackage: string | null;
  /** True when the requested browser was unavailable and we used the default. */
  fellBack: boolean;
}

interface StockScoutNativePlugin {
  listBrowsers(): Promise<{ browsers: BrowserApp[] }>;
  openInBrowser(options: {
    url: string;
    packageName?: string;
  }): Promise<OpenResult>;
  /** Returns a URL shared into the app via ACTION_SEND/ACTION_VIEW, once. */
  consumeSharedUrl(): Promise<{ url: string | null }>;
  addListener(
    eventName: "sharedUrl",
    listenerFunc: (data: { url: string }) => void,
  ): Promise<PluginListenerHandle>;
}

const Native = registerPlugin<StockScoutNativePlugin>("StockScoutNative");

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/* ───────────────────────────── Browser handling ───────────────────────────── */

/**
 * Installed apps that can open an https:// URL. Empty off-device, which is the
 * signal the settings UI uses to hide the picker.
 */
export async function listBrowsers(): Promise<BrowserApp[]> {
  if (!isNative()) return [];
  try {
    const { browsers } = await Native.listBrowsers();
    return browsers ?? [];
  } catch (err) {
    console.error("listBrowsers failed", err);
    return [];
  }
}

/**
 * Opens `url` in a full browser app — never a Custom Tab, because browser
 * extensions do not run inside those.
 */
export async function openUrl(
  url: string,
  packageName?: string | null,
): Promise<OpenResult> {
  if (!isNative()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return { opened: true, usedPackage: null, fellBack: false };
  }
  try {
    return await Native.openInBrowser({
      url,
      packageName: packageName || undefined,
    });
  } catch (err) {
    console.error("openInBrowser failed", err);
    window.open(url, "_blank");
    return { opened: true, usedPackage: null, fellBack: true };
  }
}

/* ─────────────────────────────── Share intent ─────────────────────────────── */

/** A URL that launched the app via share/deep link, or null. Consumed once. */
export async function consumeSharedUrl(): Promise<string | null> {
  if (!isNative()) return null;
  try {
    const { url } = await Native.consumeSharedUrl();
    return url ?? null;
  } catch {
    return null;
  }
}

/** Fires when a URL is shared in while the app is already running. */
export async function onSharedUrl(
  handler: (url: string) => void,
): Promise<PluginListenerHandle | null> {
  if (!isNative()) return null;
  try {
    return await Native.addListener("sharedUrl", ({ url }) => handler(url));
  } catch {
    return null;
  }
}

/* ──────────────────────────────── Clipboard ───────────────────────────────── */

export async function readClipboardText(): Promise<string | null> {
  try {
    const { value } = await Clipboard.read();
    return value ?? null;
  } catch {
    // Denied permission, empty clipboard, or no document focus — all non-fatal.
    return null;
  }
}

/* ───────────────────────────────── Storage ────────────────────────────────── */

/**
 * Capacitor Preferences persists to native SharedPreferences on Android, which
 * survives WebView data being cleared; localStorage does not.
 */
export async function storageGet<T>(key: string, fallback: T): Promise<T> {
  try {
    const { value } = await Preferences.get({ key });
    if (value == null) return fallback;
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function storageSet(key: string, value: unknown): Promise<void> {
  try {
    await Preferences.set({ key, value: JSON.stringify(value) });
  } catch (err) {
    console.error(`Failed to persist ${key}`, err);
  }
}

/**
 * One-time copy of pre-Capacitor localStorage data into Preferences, so
 * existing desktop users keep their saved presets and history.
 */
export async function migrateLegacyStorage(keys: string[]): Promise<void> {
  try {
    const { value: done } = await Preferences.get({ key: MIGRATION_FLAG });
    if (done) return;

    for (const key of keys) {
      const legacy = window.localStorage.getItem(key);
      if (legacy == null) continue;
      const { value: existing } = await Preferences.get({ key });
      if (existing == null) {
        await Preferences.set({ key, value: legacy });
      }
    }
    await Preferences.set({ key: MIGRATION_FLAG, value: "1" });
  } catch {
    // A failed migration must never block startup.
  }
}

const MIGRATION_FLAG = "stockScoutMigratedV1";
