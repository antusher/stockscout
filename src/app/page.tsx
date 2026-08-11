"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import {
  FaPlay,
  FaChevronDown,
  FaCopy,
  FaCheck,
  FaExternalLinkAlt,
  FaCog,
} from "react-icons/fa";
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import type { PluginListenerHandle } from "@capacitor/core";

import SettingsSheet from "@/components/SettingsSheet";
import {
  isNative,
  listBrowsers,
  openUrl,
  consumeSharedUrl,
  onSharedUrl,
  readClipboardText,
  storageGet,
  storageSet,
  migrateLegacyStorage,
  type BrowserApp,
} from "@/lib/native";

const PRESETS_KEY = "stockScoutPresets";
const HISTORY_KEY = "stockScoutHistory";
const SETTINGS_KEY = "stockScoutSettings";

interface AppSettings {
  browserPackage: string | null;
  autoPaste: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  browserPackage: null,
  autoPaste: true,
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [sort, setSort] = useState("nb_downloads");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [savedPresetMsg, setSavedPresetMsg] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [autoPasted, setAutoPasted] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Accordion state
  const [contentTypesExpanded, setContentTypesExpanded] = useState(false);
  const [advancedFiltersExpanded, setAdvancedFiltersExpanded] = useState(false);

  // Android integration
  const [nativeApp, setNativeApp] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [browsers, setBrowsers] = useState<BrowserApp[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);

  // Read inside native event listeners, which capture their first closure.
  const settingsOpenRef = useRef(settingsOpen);
  const autoPasteRef = useRef(DEFAULT_SETTINGS.autoPaste);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  settingsOpenRef.current = settingsOpen;
  autoPasteRef.current = settings.autoPaste;

  // Content Types — toggle switches, all ON by default
  const [types, setTypes] = useState({
    photo: true,
    illustration: true,
    vector: true,
    video: true,
    template: true,
    "3d": true,
    audio: true,
  });

  // Advanced Filters
  const [gentech, setGentech] = useState("");
  const [editorial, setEditorial] = useState(false);
  const [excludeEnterprise, setExcludeEnterprise] = useState(false);
  const [orientation, setOrientation] = useState("");
  const [isolated, setIsolated] = useState(false);
  const [panoramic, setPanoramic] = useState(false);
  const [colorFilter, setColorFilter] = useState("");
  const [videoDuration, setVideoDuration] = useState("");

  const handleTypeChange = (type: keyof typeof types) => {
    setTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const showToast = useCallback((message: string, error = false) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, error });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const contentTypeLabels: Record<string, string> = {
    photo: "Photos",
    illustration: "Illustrations",
    vector: "Vectors",
    video: "Videos",
    template: "Templates",
    "3d": "3D Assets",
    audio: "Audio",
  };

  const contentTypeParams: Record<string, string> = {
    photo: "filters[content_type:photo]",
    illustration: "filters[content_type:illustration]",
    vector: "filters[content_type:zip_vector]",
    video: "filters[content_type:video]",
    template: "filters[content_type:template]",
    "3d": "filters[content_type:3d]",
    audio: "filters[content_type:audio]",
  };

  // Active content type count
  const activeTypeCount = useMemo(() => Object.values(types).filter(Boolean).length, [types]);

  // Active advanced filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (gentech) count++;
    if (editorial) count++;
    if (excludeEnterprise) count++;
    if (orientation) count++;
    if (isolated) count++;
    if (panoramic) count++;
    if (colorFilter.trim()) count++;
    if (videoDuration) count++;
    return count;
  }, [gentech, editorial, excludeEnterprise, orientation, isolated, panoramic, colorFilter, videoDuration]);

  const buildUrl = (baseUrl: string): string => {
    const searchParams = new URLSearchParams();

    if (keyword.trim()) searchParams.append("k", keyword.trim());

    Object.entries(types).forEach(([key, enabled]) => {
      if (enabled && contentTypeParams[key]) {
        searchParams.append(contentTypeParams[key], "1");
      }
    });

    if (gentech === "exclude") searchParams.append("filters[gentech]", "exclude");
    else if (gentech === "only") searchParams.append("filters[gentech]", "only");

    if (editorial) searchParams.append("filters[editorial]", "1");
    if (excludeEnterprise) searchParams.append("filters[exclude_enterprise]", "1");
    if (orientation) searchParams.append("filters[orientation]", orientation);
    if (isolated) searchParams.append("filters[isolated:on]", "1");
    if (panoramic) searchParams.append("filters[panoramic:on]", "1");
    if (colorFilter.trim()) searchParams.append("filters[colors]", colorFilter.trim().replace("#", ""));
    if (videoDuration) searchParams.append("filters[video_duration]", videoDuration);

    searchParams.append("order", sort);
    // Removed load_type='search' as it triggers bot detection filters for external links

    const queryString = searchParams.toString();
    // Decode brackets and colons for cleaner Adobe Stock-native URL format
    const cleanQuery = queryString.replace(/%5B/g, "[").replace(/%5D/g, "]").replace(/%3A/g, ":");
    return `${baseUrl}${baseUrl.includes("?") ? "&" : cleanQuery ? "?" : ""}${cleanQuery}`;
  };

  const handleOpenInAdobeStock = async () => {
    if (isSearching) return;

    const baseUrl = url.trim();

    if (!baseUrl) {
      showToast("Enter a competitor profile URL first.", true);
      return;
    }

    if (!baseUrl.includes("stock.adobe.com")) {
      showToast("That doesn't look like an Adobe Stock contributor URL.", true);
      return;
    }

    setIsSearching(true);

    try {
      const finalUrl = buildUrl(baseUrl);

      const newHistory = [baseUrl, ...recentSearches.filter((s) => s !== baseUrl)].slice(0, 5);
      setRecentSearches(newHistory);
      void storageSet(HISTORY_KEY, newHistory);

      setGeneratedUrl(finalUrl);

      const result = await openUrl(finalUrl, settings.browserPackage);
      if (result.fellBack) {
        showToast("Your chosen browser isn't available — opened the default one.", true);
      }
    } catch {
      showToast("Couldn't build a valid URL from that input.", true);
    } finally {
      // Prevent spam clicks for 1.5 seconds
      setTimeout(() => setIsSearching(false), 1500);
    }
  };

  const handleCopyUrl = () => {
    if (generatedUrl) {
      navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleResetFilters = () => {
    setTypes({
      photo: true,
      illustration: true,
      vector: true,
      video: true,
      template: true,
      "3d": true,
      audio: true,
    });
    setGentech("");
    setEditorial(false);
    setExcludeEnterprise(false);
    setOrientation("");
    setIsolated(false);
    setPanoramic(false);
    setColorFilter("");
    setVideoDuration("");
    setSort("nb_downloads");
  };

  const applySharedUrl = useCallback(
    (incoming: string) => {
      const trimmed = incoming.trim();
      if (!trimmed.includes("stock.adobe.com")) return;
      setUrl(trimmed);
      showToast("Contributor link received.");
    },
    [showToast],
  );

  const checkClipboard = useCallback(async () => {
    const text = await readClipboardText();
    if (!text || !text.includes("stock.adobe.com/contributor/")) return;
    setUrl((current) => {
      // Never clobber something the user is in the middle of typing.
      if (current.trim()) return current;
      setAutoPasted(true);
      setTimeout(() => setAutoPasted(false), 3000);
      return text.trim();
    });
  }, []);

  /* ─── Startup: restore state, pick up a shared link, wire native events ─── */
  useEffect(() => {
    let cancelled = false;
    const handles: PluginListenerHandle[] = [];

    const boot = async () => {
      const native = isNative();
      if (cancelled) return;
      setNativeApp(native);

      if (native) {
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
        StatusBar.setBackgroundColor({ color: "#07070a" }).catch(() => {});
      }

      await migrateLegacyStorage([PRESETS_KEY, HISTORY_KEY, SETTINGS_KEY]);

      const savedSettings = await storageGet<AppSettings>(SETTINGS_KEY, DEFAULT_SETTINGS);
      const merged = { ...DEFAULT_SETTINGS, ...savedSettings };
      if (cancelled) return;
      setSettings(merged);
      autoPasteRef.current = merged.autoPaste;

      const presets = await storageGet<Record<string, unknown> | null>(PRESETS_KEY, null);
      if (presets && !cancelled) {
        const p = presets as Record<string, never>;
        if (p.types) setTypes((prev) => ({ ...prev, ...(p.types as object) }));
        if (p.gentech !== undefined) setGentech(p.gentech);
        if (p.editorial !== undefined) setEditorial(p.editorial);
        if (p.excludeEnterprise !== undefined) setExcludeEnterprise(p.excludeEnterprise);
        if (p.orientation !== undefined) setOrientation(p.orientation);
        if (p.isolated !== undefined) setIsolated(p.isolated);
        if (p.panoramic !== undefined) setPanoramic(p.panoramic);
        if (p.colorFilter !== undefined) setColorFilter(p.colorFilter);
        if (p.videoDuration !== undefined) setVideoDuration(p.videoDuration);
        if (p.sort !== undefined) setSort(p.sort);
      }

      const history = await storageGet<string[]>(HISTORY_KEY, []);
      if (!cancelled && Array.isArray(history)) setRecentSearches(history);

      if (native) {
        const found = await listBrowsers();
        if (!cancelled) setBrowsers(found);

        const handle = await onSharedUrl(applySharedUrl);
        if (handle) handles.push(handle);

        handles.push(
          await App.addListener("resume", () => {
            if (autoPasteRef.current) void checkClipboard();
          }),
        );

        handles.push(
          await App.addListener("backButton", () => {
            if (settingsOpenRef.current) {
              setSettingsOpen(false);
              return;
            }
            App.exitApp();
          }),
        );
      }

      // A link shared into the app wins over whatever is on the clipboard.
      const shared = await consumeSharedUrl();
      if (cancelled) return;
      if (shared) {
        applySharedUrl(shared);
      } else if (merged.autoPaste) {
        // Small delay so the WebView has document focus before reading.
        setTimeout(() => {
          if (!cancelled) void checkClipboard();
        }, 500);
      }
    };

    void boot();

    return () => {
      cancelled = true;
      handles.forEach((h) => void h.remove());
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [applySharedUrl, checkClipboard]);

  const handleSavePresets = () => {
    const preset = {
      types, gentech, editorial, excludeEnterprise, orientation, isolated, panoramic, colorFilter, videoDuration, sort
    };
    void storageSet(PRESETS_KEY, preset);
    setSavedPresetMsg(true);
    setTimeout(() => setSavedPresetMsg(false), 2000);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void storageSet(SETTINGS_KEY, next);
      return next;
    });
  };

  const selectedBrowserLabel = useMemo(() => {
    if (!settings.browserPackage) return null;
    return browsers.find((b) => b.packageName === settings.browserPackage)?.label ?? null;
  }, [browsers, settings.browserPackage]);

  return (
    <div className="container">
      {/* ─── Header ─── */}
      <header className="app-header">
        <div className="app-header-left">
          <div className="logo-mark">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="./icon.png" alt="StockScout" width={28} height={28} style={{ borderRadius: '4px' }} />
          </div>
          <span className="brand-name">STOCKSCOUT</span>
        </div>
        <button
          className="icon-button"
          onClick={() => setSettingsOpen(true)}
          aria-label="Settings"
        >
          <FaCog />
        </button>
      </header>

      {/* ─── Section Label ─── */}
      <div className="section-label">RESEARCH</div>

      {/* ─── Main Panel ─── */}
      <div className="main-panel">
        {/* Competitor URL Input */}
        <div>
          <label className="field-label" style={{ display: 'flex', alignItems: 'center' }}>
            Competitor Profile URL
            {autoPasted && (
              <span className="status-note">
                <FaCheck size={10} /> Auto-pasted
              </span>
            )}
          </label>
          <input
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="glass-input"
            placeholder="https://stock.adobe.com/contributor/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          {recentSearches.length > 0 && (
            <div className="chip-row">
              {recentSearches.map((searchUrl, idx) => {
                const displayUrl = searchUrl.replace('https://stock.adobe.com/contributor/', '').split('?')[0] || "Contributor";
                return (
                  <button
                    key={idx}
                    className="chip"
                    onClick={() => setUrl(searchUrl)}
                    title={searchUrl}
                  >
                    {displayUrl.length > 25 ? displayUrl.substring(0, 25) + '...' : displayUrl}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Keyword Input */}
        <div>
          <label className="field-label">Search Keyword (Optional)</label>
          <input
            type="text"
            className="glass-input"
            placeholder="e.g., abstract bokeh, minimal portrait"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>

        {/* ─── Content Types Accordion ─── */}
        <div className={`accordion ${contentTypesExpanded ? "expanded" : ""}`}>
          <div className="accordion-header" onClick={() => setContentTypesExpanded(!contentTypesExpanded)}>
            <div className="accordion-header-left">
              <FaPlay className={`accordion-arrow ${contentTypesExpanded ? "open" : ""}`} />
              CONTENT TYPES
              <span className="accordion-count">{activeTypeCount}</span>
            </div>
          </div>
          <div className={`accordion-body ${contentTypesExpanded ? "open" : ""}`}>
            <div className="accordion-body-inner">
              {Object.keys(types).map((type) => (
                <label key={type} className="toggle-item">
                  <div className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={types[type as keyof typeof types]}
                      onChange={() => handleTypeChange(type as keyof typeof types)}
                    />
                    <span className="toggle-slider"></span>
                  </div>
                  {contentTypeLabels[type] || type}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* ─── Advanced Filters Accordion ─── */}
        <div className={`accordion ${advancedFiltersExpanded ? "expanded" : ""}`}>
          <div className="accordion-header" onClick={() => setAdvancedFiltersExpanded(!advancedFiltersExpanded)}>
            <div className="accordion-header-left">
              <FaPlay className={`accordion-arrow ${advancedFiltersExpanded ? "open" : ""}`} />
              ADVANCED FILTERS
              {activeFilterCount > 0 && <span className="accordion-count">{activeFilterCount}</span>}
            </div>
            <div className="accordion-header-actions">
              {activeFilterCount > 0 && (
                <button
                  className="ghost-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetFilters();
                  }}
                >
                  Reset All
                </button>
              )}
              <button
                className={`ghost-button ${savedPresetMsg ? "saved" : "gold"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSavePresets();
                }}
              >
                {savedPresetMsg ? "Saved!" : "Save Defaults"}
              </button>
            </div>
          </div>
          <div className={`accordion-body ${advancedFiltersExpanded ? "open" : ""}`}>
            <div className="accordion-body-inner">
              {/* Generative AI */}
              <div>
                <label className="field-label">Generative AI</label>
                <div className="select-wrapper">
                  <select className="glass-input" value={gentech} onChange={(e) => setGentech(e.target.value)}>
                    <option value="">Any</option>
                    <option value="exclude">Exclude AI</option>
                    <option value="only">Only AI</option>
                  </select>
                  <FaChevronDown className="select-arrow-icon" />
                </div>
              </div>

              {/* Toggles */}
              <div className="filter-divider" />
              <label className="toggle-item">
                <div className="toggle-switch">
                  <input type="checkbox" checked={editorial} onChange={() => setEditorial(!editorial)} />
                  <span className="toggle-slider"></span>
                </div>
                Show Editorial Content
              </label>
              <label className="toggle-item">
                <div className="toggle-switch">
                  <input type="checkbox" checked={excludeEnterprise} onChange={() => setExcludeEnterprise(!excludeEnterprise)} />
                  <span className="toggle-slider"></span>
                </div>
                Exclude Enterprise-only Content
              </label>

              {/* Orientation */}
              <div className="filter-divider" />
              <div>
                <label className="field-label">Orientation</label>
                <div className="select-wrapper">
                  <select className="glass-input" value={orientation} onChange={(e) => setOrientation(e.target.value)}>
                    <option value="">Any</option>
                    <option value="horizontal">Horizontal</option>
                    <option value="vertical">Vertical</option>
                    <option value="square">Square</option>
                  </select>
                  <FaChevronDown className="select-arrow-icon" />
                </div>
              </div>

              <label className="toggle-item">
                <div className="toggle-switch">
                  <input type="checkbox" checked={isolated} onChange={() => setIsolated(!isolated)} />
                  <span className="toggle-slider"></span>
                </div>
                Isolated Assets
              </label>
              <label className="toggle-item">
                <div className="toggle-switch">
                  <input type="checkbox" checked={panoramic} onChange={() => setPanoramic(!panoramic)} />
                  <span className="toggle-slider"></span>
                </div>
                Panoramic
              </label>

              {/* Color Filter */}
              <div className="filter-divider" />
              <div>
                <label className="field-label">Color Filter</label>
                <input
                  type="text"
                  className="glass-input mono"
                  placeholder="e.g., FF0000"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  value={colorFilter}
                  onChange={(e) => setColorFilter(e.target.value)}
                />
              </div>

              {/* Video Duration */}
              <div>
                <label className="field-label">Video Duration</label>
                <div className="select-wrapper">
                  <select className="glass-input" value={videoDuration} onChange={(e) => setVideoDuration(e.target.value)}>
                    <option value="">None</option>
                    <option value="10">Up to 10 seconds</option>
                    <option value="30-">Over 30 seconds</option>
                    <option value="all">Any duration</option>
                  </select>
                  <FaChevronDown className="select-arrow-icon" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Sort By ─── */}
        <div>
          <label className="field-label">Sort By</label>
          <div className="select-wrapper">
            <select
              className="glass-input"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="relevance">Best Match</option>
              <option value="nb_downloads">Most Downloaded</option>
              <option value="creation">Newest</option>
              <option value="undiscovered">Undiscovered</option>
              <option value="featured">Featured</option>
            </select>
            <FaChevronDown className="select-arrow-icon" />
          </div>
        </div>

        {/* ─── Submit Button ─── */}
        <div className="cta-dock">
          <button
            className="primary-button"
            onClick={handleOpenInAdobeStock}
            disabled={isSearching}
          >
            {isSearching ? "OPENING..." : "OPEN IN ADOBE STOCK"}
            {!isSearching && <FaExternalLinkAlt style={{ fontSize: "0.7rem" }} />}
          </button>
          {nativeApp && selectedBrowserLabel && (
            <p className="sheet-hint muted" style={{ textAlign: "center", marginTop: 8 }}>
              Opens in {selectedBrowserLabel}
            </p>
          )}
        </div>

        {/* ─── Generated URL ─── */}
        {generatedUrl && (
          <div className="url-section">
            <label className="field-label">Generated URL</label>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                className="glass-input generated-url"
                value={generatedUrl}
                readOnly
              />
              <button
                onClick={handleCopyUrl}
                className={`copy-btn ${copied ? "copied" : ""}`}
                title="Copy URL"
                aria-label="Copy URL"
              >
                {copied ? <FaCheck /> : <FaCopy />}
              </button>
            </div>
          </div>
        )}
      </div>

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isNativeApp={nativeApp}
        browsers={browsers}
        selectedPackage={settings.browserPackage}
        onSelectBrowser={(packageName) => updateSettings({ browserPackage: packageName })}
        autoPaste={settings.autoPaste}
        onAutoPasteChange={(enabled) => updateSettings({ autoPaste: enabled })}
      />

      {toast && (
        <div className={`toast ${toast.error ? "error" : ""}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
