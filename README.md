# StockScout

Adobe Stock competitor research tool. You paste a contributor profile URL, pick
content types, filters and a sort order, and StockScout builds the Adobe Stock
search URL and opens it in a browser.

One codebase, three targets:

| Target | Entry point | Build |
| --- | --- | --- |
| Web | `src/app/page.tsx` | `npm run dev` |
| Windows desktop | `main.js` (Electron) | `npm run electron:build` |
| Android | `android/` (Capacitor) | `npm run android:debug` |

All three load the same static export from `out/`.

---

## Development

```bash
npm install
```

```bash
npm run dev
```

Desktop shell with hot reload:

```bash
npm run electron:dev
```

---

## Android

### Prerequisites

Capacitor 8 needs a real Android toolchain — the JS install alone is not enough:

- **JDK 21** (Temurin recommended), with `JAVA_HOME` set
- **Android Studio** with SDK Platform 36 and platform-tools, with `ANDROID_HOME` set

Verify both with `java -version` and `adb --version` before building.

### Debug build

```bash
npm run android:debug
```

That runs `next build`, copies `out/` into the Android project, and produces
`android/app/build/outputs/apk/debug/app-debug.apk`.

Install it on a connected device (USB debugging on):

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

To work in Android Studio instead:

```bash
npm run android:open
```

### Release build

1. Create a keystore. Pick your own passwords — they are not recoverable, and
   losing them means you can never ship an update that installs over this app.

   ```bash
   keytool -genkey -v -keystore android/stockscout.jks -keyalg RSA -keysize 2048 -validity 10000 -alias stockscout
   ```

2. Create `android/key.properties` (gitignored — never commit it):

   ```properties
   storeFile=../stockscout.jks
   storePassword=<store password>
   keyAlias=stockscout
   keyPassword=<key password>
   ```

3. Build:

   ```bash
   npm run android:release
   ```

   Output: `android/app/build/outputs/apk/release/app-release.apk`. Without
   `key.properties` the same command still succeeds but emits an unsigned APK,
   which Android will refuse to install.

Bump `versionCode` and `versionName` in `android/app/build.gradle` for each
release you distribute.

### Icons and splash screens

Source images live in `assets/`. After changing them:

```bash
npm run android:assets
```

---

## Android-specific behaviour

**Results open in a full browser app, never a Custom Tab.** Browser extensions
do not run inside Custom Tabs, and extension support is the reason for using a
browser like Quetta rather than Chrome. Settings → *Open results in* lists every
installed browser and remembers the choice, so the phone's system default
browser does not have to change. If the chosen browser is uninstalled, the app
falls back to the system default and says so.

**Share a link into StockScout.** From a browser or the Adobe Stock app, use
Share → StockScout on a contributor link and it lands in the URL field. This is
more reliable than clipboard auto-paste, which Android restricts for background
apps. Auto-paste is still available and can be switched off in Settings.

The app deliberately does **not** register an `ACTION_VIEW` filter for
`stock.adobe.com`, so it never competes with your browser to open Adobe Stock
links.

**Storage.** Presets, history and settings are kept in native preferences via
`@capacitor/preferences`, which survives clearing WebView data. Data saved by
older desktop builds is migrated out of `localStorage` on first run.

---

## Project layout

```
src/app/page.tsx          Main screen
src/components/           Settings sheet
src/lib/native.ts         Capacitor bridge, with web/Electron fallbacks
capacitor.config.ts       App id, splash, status bar
android/                  Generated native project (committed)
  .../StockScoutNativePlugin.java   Browser picker + share intake
assets/                   Icon and splash sources
main.js                   Electron shell
```

`src/lib/native.ts` degrades gracefully: on web and in Electron there is no
Capacitor runtime, so it falls back to `window.open` and `localStorage`. That
keeps a single `page.tsx` working on every target.
