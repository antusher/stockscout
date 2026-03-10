"use client";

import { useState, useMemo, useEffect } from "react";
import { FaPlay, FaChevronDown, FaCopy, FaCheck, FaExternalLinkAlt } from "react-icons/fa";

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

  const handleOpenInAdobeStock = () => {
    if (isSearching) return;
    
    if (!url) {
      alert("Please enter a Competitor Profile URL first.");
      return;
    }

    try {
      setIsSearching(true);
      const baseUrl = url.trim();

      if (!baseUrl.includes("stock.adobe.com")) {
        alert("Please enter a valid Adobe Stock Contributor URL.");
        setIsSearching(false);
        return;
      }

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
      const cleanQuery = queryString.replace(/%5B/g, '[').replace(/%5D/g, ']').replace(/%3A/g, ':');
      const finalUrl = `${baseUrl}${baseUrl.includes("?") ? "&" : cleanQuery ? "?" : ""}${cleanQuery}`;

      const newHistory = [baseUrl, ...recentSearches.filter(s => s !== baseUrl)].slice(0, 5);
      setRecentSearches(newHistory);
      try {
        localStorage.setItem("stockScoutHistory", JSON.stringify(newHistory));
      } catch (e) {
        // ignore
      }

      setGeneratedUrl(finalUrl);
      window.open(finalUrl, "_blank");

      // Prevent spam clicks for 1.5 seconds
      setTimeout(() => setIsSearching(false), 1500);
    } catch {
      alert("Invalid URL structure.");
      setIsSearching(false);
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

  useEffect(() => {
    try {
      const saved = localStorage.getItem("stockScoutPresets");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.types) setTypes(prev => ({ ...prev, ...parsed.types }));
        if (parsed.gentech !== undefined) setGentech(parsed.gentech);
        if (parsed.editorial !== undefined) setEditorial(parsed.editorial);
        if (parsed.excludeEnterprise !== undefined) setExcludeEnterprise(parsed.excludeEnterprise);
        if (parsed.orientation !== undefined) setOrientation(parsed.orientation);
        if (parsed.isolated !== undefined) setIsolated(parsed.isolated);
        if (parsed.panoramic !== undefined) setPanoramic(parsed.panoramic);
        if (parsed.colorFilter !== undefined) setColorFilter(parsed.colorFilter);
        if (parsed.videoDuration !== undefined) setVideoDuration(parsed.videoDuration);
        if (parsed.sort !== undefined) setSort(parsed.sort);
      }
    } catch (e) {
      console.error("Failed to load presets", e);
    }

    try {
      const savedHistory = localStorage.getItem("stockScoutHistory");
      if (savedHistory) {
        setRecentSearches(JSON.parse(savedHistory));
      }
    } catch (e) {
      console.error("Failed to load history", e);
    }

    const checkClipboard = async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.includes("stock.adobe.com/contributor/")) {
          setUrl(text.trim());
          setAutoPasted(true);
          setTimeout(() => setAutoPasted(false), 3000);
        }
      } catch (e) {
        // ignore clipboard errors
      }
    };
    // Small delay to ensure document focus
    setTimeout(checkClipboard, 500);
  }, []);

  const handleSavePresets = () => {
    const preset = {
      types, gentech, editorial, excludeEnterprise, orientation, isolated, panoramic, colorFilter, videoDuration, sort
    };
    try {
      localStorage.setItem("stockScoutPresets", JSON.stringify(preset));
      setSavedPresetMsg(true);
      setTimeout(() => setSavedPresetMsg(false), 2000);
    } catch (e) {
      console.error("Failed to save presets", e);
    }
  };

  return (
    <div className="container">
      {/* ─── Header ─── */}
      <header className="app-header">
        <div className="logo-mark">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="./icon.png" alt="StockScout" width={28} height={28} style={{ borderRadius: '4px' }} />
        </div>
        <span className="brand-name">STOCKSCOUT</span>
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
              <span style={{ color: 'var(--accent-green)', marginLeft: '12px', fontSize: '0.65rem', display: 'flex', alignItems: 'center', gap: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <FaCheck size={10} /> Auto-pasted
              </span>
            )}
          </label>
          <input
            type="text"
            className="glass-input"
            placeholder="https://stock.adobe.com/contributor/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          {recentSearches.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
              {recentSearches.map((searchUrl, idx) => {
                const displayUrl = searchUrl.replace('https://stock.adobe.com/contributor/', '').split('?')[0] || "Contributor";
                return (
                  <button
                    key={idx}
                    style={{
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      color: 'var(--text-tertiary)',
                      fontSize: '0.65rem',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                    }}
                    onClick={() => setUrl(searchUrl)}
                    onMouseOver={(e) => {
                      e.currentTarget.style.color = 'var(--text-primary)';
                      e.currentTarget.style.borderColor = 'var(--border-default)';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.color = 'var(--text-tertiary)';
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    }}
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

        {/* ─── Advanced Filters Accordion ─── */}
        <div className={`accordion ${advancedFiltersExpanded ? "expanded" : ""}`}>
          <div className="accordion-header" onClick={() => setAdvancedFiltersExpanded(!advancedFiltersExpanded)}>
            <div className="accordion-header-left">
              <FaPlay className={`accordion-arrow ${advancedFiltersExpanded ? "open" : ""}`} />
              ADVANCED FILTERS
              {activeFilterCount > 0 && <span className="accordion-count">{activeFilterCount}</span>}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {activeFilterCount > 0 && (
                <button
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-tertiary)',
                    fontSize: '0.65rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    cursor: 'pointer',
                    padding: '4px 8px',
                    transition: 'color 0.2s'
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResetFilters();
                  }}
                  onMouseOver={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
                  onMouseOut={(e) => (e.currentTarget.style.color = 'var(--text-tertiary)')}
                >
                  Reset All
                </button>
              )}
              <button
                style={{
                  background: savedPresetMsg ? 'rgba(52, 211, 153, 0.1)' : 'rgba(238, 194, 105, 0.05)',
                  border: `1px solid ${savedPresetMsg ? 'rgba(52, 211, 153, 0.3)' : 'var(--border-subtle)'}`,
                  borderRadius: '4px',
                  color: savedPresetMsg ? 'var(--accent-green)' : 'var(--gold-300)',
                  fontSize: '0.65rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  transition: 'all 0.2s'
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSavePresets();
                }}
                onMouseOver={(e) => !savedPresetMsg && (e.currentTarget.style.borderColor = 'var(--border-default)')}
                onMouseOut={(e) => !savedPresetMsg && (e.currentTarget.style.borderColor = 'var(--border-subtle)')}
              >
                {savedPresetMsg ? "Saved!" : "Save Defaults"}
              </button>
            </div>
          </div>
          <div className={`accordion-body ${advancedFiltersExpanded ? "open" : ""}`}>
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

        {/* ─── Sort By ─── */}
        <div>
          <label className="field-label">Sort By</label>
          <div className="select-wrapper">
            <select
              className="glass-input"
              style={{ appearance: "none", paddingRight: "40px", cursor: "pointer" }}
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
        <button 
          className="primary-button" 
          onClick={handleOpenInAdobeStock}
          disabled={isSearching}
          style={{ opacity: isSearching ? 0.7 : 1, cursor: isSearching ? 'not-allowed' : 'pointer' }}
        >
          {isSearching ? "OPENING..." : "OPEN IN ADOBE STOCK"}
          {!isSearching && <FaExternalLinkAlt style={{ fontSize: "0.7rem" }} />}
        </button>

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
              >
                {copied ? <FaCheck /> : <FaCopy />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
