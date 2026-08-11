"use client";

import { useEffect } from "react";
import { FaTimes, FaCheck, FaGlobe, FaAndroid } from "react-icons/fa";
import type { BrowserApp } from "@/lib/native";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  isNativeApp: boolean;
  browsers: BrowserApp[];
  /** null means "let Android decide" (system default browser). */
  selectedPackage: string | null;
  onSelectBrowser: (packageName: string | null) => void;
  autoPaste: boolean;
  onAutoPasteChange: (enabled: boolean) => void;
}

export default function SettingsSheet({
  open,
  onClose,
  isNativeApp,
  browsers,
  selectedPackage,
  onSelectBrowser,
  autoPaste,
  onAutoPasteChange,
}: SettingsSheetProps) {
  // Don't let the page scroll underneath the sheet.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  const selectedIsMissing =
    selectedPackage !== null &&
    browsers.length > 0 &&
    !browsers.some((b) => b.packageName === selectedPackage);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" />

        <div className="sheet-header">
          <span className="sheet-title">Settings</span>
          <button className="icon-button" onClick={onClose} aria-label="Close settings">
            <FaTimes />
          </button>
        </div>

        <div className="sheet-body">
          {/* ─── Browser picker ─── */}
          <div className="sheet-section">
            <div className="sheet-section-title">Open results in</div>
            <p className="sheet-hint">
              Results open in a full browser app so your extensions keep working.
            </p>

            {!isNativeApp ? (
              <p className="sheet-hint muted">
                Browser selection is available in the Android app only.
              </p>
            ) : browsers.length === 0 ? (
              <p className="sheet-hint muted">No browser apps found on this device.</p>
            ) : (
              <div className="browser-list">
                <button
                  className={`browser-option ${selectedPackage === null ? "selected" : ""}`}
                  onClick={() => onSelectBrowser(null)}
                >
                  <FaAndroid className="browser-icon" />
                  <span className="browser-label">
                    System default
                    <span className="browser-sub">Whatever Android is set to use</span>
                  </span>
                  {selectedPackage === null && <FaCheck className="browser-check" />}
                </button>

                {browsers.map((browser) => (
                  <button
                    key={browser.packageName}
                    className={`browser-option ${
                      selectedPackage === browser.packageName ? "selected" : ""
                    }`}
                    onClick={() => onSelectBrowser(browser.packageName)}
                  >
                    <FaGlobe className="browser-icon" />
                    <span className="browser-label">
                      {browser.label}
                      <span className="browser-sub">{browser.packageName}</span>
                    </span>
                    {selectedPackage === browser.packageName && (
                      <FaCheck className="browser-check" />
                    )}
                  </button>
                ))}
              </div>
            )}

            {selectedIsMissing && (
              <p className="sheet-hint warn">
                The browser you picked is no longer installed. Results will open in the
                system default until you choose another.
              </p>
            )}
          </div>

          {/* ─── Clipboard ─── */}
          <div className="sheet-section">
            <div className="sheet-section-title">Clipboard</div>
            <label className="toggle-item">
              <div className="toggle-switch">
                <input
                  type="checkbox"
                  checked={autoPaste}
                  onChange={() => onAutoPasteChange(!autoPaste)}
                />
                <span className="toggle-slider" />
              </div>
              Auto-paste contributor links
            </label>
            <p className="sheet-hint muted">
              Checks the clipboard when the app opens. Sharing a link into StockScout
              is more reliable on Android.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
