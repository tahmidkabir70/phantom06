# PHANTOM

**Offline-first Academic Formula Sheet · Progressive Web App · Native Android Kotlin WebView Browser**

PHANTOM combines a fast, offline-capable Formula Sheet (Physics, General Mathematics, and Higher Mathematics) with a focused Instagram browsing environment. It runs at strictly **$0 hosting cost** as a static Progressive Web App on **Cloudflare Pages** and includes a complete Android Studio-compatible Kotlin + WebView project with app-scoped storage and optional native gesture shortcuts.

---

## 1. Project Overview

PHANTOM provides two primary experiences connected by a lightweight transition screen:

1. **Formula Sheet** — Long, vertically scrollable, offline-ready study reference with mathematical typesetting, symbol search, chapter navigation, favourites, bookmarks, and automatic scroll position memory.
2. **Instagram Browser** — Official destination (`https://www.instagram.com/`). On Android, it runs inside an isolated app-scoped `WebView` with configurable native gesture shortcuts. On web/PWA, PHANTOM explains browser embedding limitations transparently instead of presenting a broken iframe.

## 2. Main Features

- **Formula Sheet**: 31 structured formulas across Physics, General Mathematics, and Higher Mathematics organized by subject, chapter, topic, equation, explanation, symbol definitions, SI units, and clickable related formulas.
- **Offline Math Rendering**: Powered by locally bundled **KaTeX** — no external CDN requests required after build.
- **Search & Symbol Shortcuts**: Instant keyword and mathematical symbol search (`Δ`, `α`, `θ`, `λ`, `ω`, `π`, `σ`, `ε`, `∫`, `∑`, `√`, `±`, `∞`, `²`).
- **Scroll Preservation**: Returning from the Transition screen, Instagram Browser, Settings, or Gesture Settings restores your exact previous scroll position.
- **Transition Screen**: Deep black canvas with subtle particle motion, counter-rotating orbital rings, reduced-motion support, and real offline error handling (no fake progress bars).
- **PWA Compliance**: Web App Manifest (`manifest.webmanifest`), Workbox Service Worker with cache versioning, `192×192`, `512×512`, `maskable`, and `180×180` PNG icons, in-app install button with iOS Safari guide, and offline fallback page.
- **Native Android WebView Project**: Complete Kotlin project (`com.phantom.browser`, minSdk 26, targetSdk 34 / Android 14) with dual WebView architecture, HTTPS-only URL validation, cookie/storage management, and local data clearing dialog.
- **Gesture Navigation**: Configurable **Double Tap to Return** and **Two-Finger Top-to-Bottom Swipe** implemented natively in Kotlin above the WebView, plus an interactive live demonstration pad in both web and Android Gesture Settings.

## 3. Technology Stack

- **Web & PWA**: Vite, TypeScript, React 19, Tailwind CSS v4, KaTeX, Lucide Icons, `vite-plugin-pwa` (Workbox).
- **Static Hosting**: Cloudflare Pages (`dist/` output directory). Zero backend required.
- **Android**: Kotlin 1.9, Android WebView, AndroidX WebKit, Material 3, Gradle Kotlin DSL (minSdk 26, targetSdk 34).
- **Local Storage**: `localStorage` for web preferences and `SharedPreferences` for Android gesture settings.

## 4. Project Structure

```text
PHANTOM/
├── index.html                        # Entry HTML with PWA & theme meta tags
├── vite.config.ts                    # Vite + VitePWA Workbox configuration
├── tsconfig.json                     # TypeScript config
├── package.json                      # Dependencies and build scripts
├── metadata.json                     # App metadata
├── public/
│   ├── _headers                      # Cloudflare Pages security, MIME & cache headers
│   ├── _redirects                    # Cloudflare Pages SPA fallback routing
│   ├── icon.svg                      # Vector PHANTOM emblem
│   ├── offline.html                  # Standalone offline fallback page
│   ├── apple-touch-icon.png          # 180×180 iOS Safari touch icon
│   ├── pwa-192x192.png               # 192×192 PWA icon
│   ├── pwa-512x512.png               # 512×512 PWA icon
│   └── pwa-maskable-512x512.png      # 512×512 padded maskable icon
├── src/
│   ├── main.tsx                      # Entry point & Service Worker registration
│   ├── index.css                     # Semantic theme tokens, Tailwind v4, KaTeX styles
│   ├── types.ts                      # TypeScript interfaces & defaults
│   ├── App.tsx                       # Shell, 3-zone header, mobile thumb nav, router
│   ├── data/
│   │   └── formulas.ts               # Physics, General Math & Higher Math formulas
│   ├── hooks/
│   │   ├── useStorage.ts             # Safe localStorage preferences & clear utility
│   │   └── usePWA.ts                 # Install prompt & online/offline hooks
│   └── components/
│       ├── PhantomLogo.tsx           # Custom geometric SVG logo
│       ├── MathBlock.tsx             # Offline-safe KaTeX renderer
│       ├── InstallButton.tsx         # In-app PWA install prompt + iOS guide
│       ├── FormulaSheetView.tsx      # Searchable scrollable Formula Sheet
│       ├── TransitionScreen.tsx      # Futuristic particle & orbital transition
│       ├── InstagramBrowserView.tsx  # Honest browser entry & Android bridge view
│       ├── GestureSettingsView.tsx   # Gesture toggles, warning & interactive test pad
│       ├── SettingsView.tsx          # Theme, reduced motion, storage inspector
│       └── AboutView.tsx             # Architecture, version & privacy summary
└── android/
    ├── settings.gradle.kts
    ├── build.gradle.kts
    ├── gradle.properties
    └── app/
        ├── build.gradle.kts          # Min SDK 26, Target SDK 34, PHANTOM_PAGES_URL
        ├── proguard-rules.pro
        └── src/main/
            ├── AndroidManifest.xml   # Minimal permissions (INTERNET, ACCESS_NETWORK_STATE)
            ├── java/com/phantom/browser/
            │   ├── MainActivity.kt
            │   ├── WebViewManager.kt
            │   ├── GestureController.kt
            │   ├── GestureSettings.kt
            │   ├── PhantomTouchFrameLayout.kt
            │   └── GestureSettingsActivity.kt
            └── res/
                ├── layout/ (activity_main.xml, activity_gesture_settings.xml)
                ├── values/ (colors.xml, strings.xml, themes.xml)
                ├── drawable/ (ic_phantom_logo.xml, launcher vectors)
                ├── mipmap-anydpi-v26/ic_launcher.xml
                └── xml/network_security_config.xml
```

## 5. Local Development

```bash
npm install
npm run dev
```

Build the production static bundle for Cloudflare Pages:

```bash
npm run build
```

Output is written to `dist/`.

## 6. PWA Installation

- **Android (Chrome / Edge / Brave)**: Open the HTTPS Cloudflare Pages URL and tap **Install PHANTOM** inside Settings (or browser menu → Install app).
- **iOS Safari**: Open in Safari → tap **Share** → **Add to Home Screen**.
- **Desktop (Chrome / Edge)**: Click the install icon in the address bar or use Settings → **Install PHANTOM**.

## 7. Cloudflare Pages Deployment

Cloudflare Pages is the only hosting platform targeted by this project (strictly $0 free tier, no Workers required).

1. Sign in to the Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your PHANTOM GitHub repository.
3. Configure build settings:
   - **Framework preset**: `Vite` (or `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Deploy. `public/_headers` and `public/_redirects` are automatically copied to `dist/`.

## 8. GitHub Setup

```bash
git init
git add .
git commit -m "Initial PHANTOM release"
git branch -M main
git remote add origin https://github.com/<your-username>/PHANTOM.git
git push -u origin main
```

Future updates pushed to `main` trigger automatic Cloudflare Pages rebuilds.

## 9. Android Setup

1. Open the `android/` directory in **Android Studio** (Giraffe / Iguana / Ladybug or newer with JDK 17).
2. Open `android/app/build.gradle.kts` and replace the placeholder URL:
   ```kotlin
   buildConfigField(
       "String",
       "PHANTOM_PAGES_URL",
       "\"https://YOUR-PHANTOM-PROJECT.pages.dev/\""
   )
   ```
   with your live Cloudflare Pages HTTPS URL.
3. Sync Gradle in Android Studio.

## 10. Android Build Instructions

Build a debug APK from Android Studio (**Build → Build Bundle(s) / APK(s) → Build APK(s)**) or via terminal:

```bash
cd android
./gradlew assembleDebug
```

*Note: APK compilation must be executed locally with the Android SDK/Gradle installed; this web generation environment does not run Android Studio or claim a compiled APK binary.*

## 11. WebView Session Isolation

PHANTOM stores Instagram cookies, DOM storage, and WebView cache inside its own Android app sandbox (`com.phantom.browser`). The external Instagram Android app cannot read PHANTOM's app-scoped WebView storage, and PHANTOM never writes credentials to Android Account Manager.

Clearing local data inside PHANTOM removes app-scoped cookies, `WebStorage`, and cache. It **does not** erase Instagram server-side sessions, login history, or account activity. PHANTOM does not promise anonymity or invisibility.

## 12. Instagram Limitations

- **Web / PWA**: Instagram sends `X-Frame-Options` and CSP headers preventing iframe embedding. A PWA cannot create an isolated browser engine or detect gestures inside `instagram.com`.
- **Android WebView**: Instagram may restrict certain login flows, OAuth prompts, passkeys, or media playback features inside embedded WebViews. PHANTOM explains limitations honestly rather than bypassing restrictions.

## 13. Gesture Configuration

Implemented natively in `GestureController.kt` via `PhantomTouchFrameLayout.dispatchTouchEvent`:

- **Double Tap to Return** *(Default: Enabled)* — Rapid double tap inside the WebView returns immediately to the Formula Sheet without confirmation dialogs or repeated Back presses.
- **Two-Finger Swipe Down** *(Default: Enabled)* — Exactly two fingers starting in the upper 65% of the WebView moving downward together trigger an immediate return. Opposite-direction pinches and single-finger scrolling are ignored.
- All settings persist in `SharedPreferences` (`phantom_gesture_settings`) and can be toggled or reset inside **Gesture Settings**.

## 14. Double-Tap Interaction Conflict

Instagram uses double-tap on posts to **Like** content. When **Double Tap to Return** is enabled, both actions compete on the same touch surface and **cannot reliably operate simultaneously**. A prominent warning is shown in Gesture Settings on both web and Android so you can disable Double Tap anytime and use **Two-Finger Swipe Down** or the explicit **Formulas** toolbar button instead.

## 15. Privacy and Security

- HTTPS-only hosting and Android `network_security_config.xml` (`cleartextTrafficPermitted="false"`).
- No backend servers, no analytics, no ad SDKs, no credential capture, and no unsafe JS bridge on the Instagram WebView.
- `PhantomAndroidBridge` is mounted **only** on PHANTOM's own hosted Formula Sheet origin — never on Instagram pages.
- External Instagram domains are configured as `NetworkOnly` in the Service Worker so login pages and private session data are never cached.

## 16. Offline Functionality

The Service Worker precaches HTML, CSS, JavaScript, KaTeX math fonts, and app icons. Once visited online, the entire Formula Sheet, search, bookmarks, and preferences continue working offline with a visible offline connectivity indicator. External sites (Instagram) require an active internet connection.

## 17. Troubleshooting

- **Formula Sheet blank on Android**: Confirm `PHANTOM_PAGES_URL` in `android/app/build.gradle.kts` points to a valid live HTTPS Cloudflare Pages URL.
- **Double Tap triggers too easily while scrolling**: Open **Gesture Settings** and shorten the double-tap timing window, or disable Double Tap and use Two-Finger Swipe Down.
- **Service Worker serving older assets**: Reload twice or use Settings → **Clear local website data** to refresh cached resources.
- **Instagram login blocked in WebView**: Some account security settings restrict embedded WebView logins; use a standard browser or the official app if Instagram blocks a login attempt.

## 18. Known Limitations

- Web/PWA preview cannot run a sandboxed browser engine or intercept gestures on `instagram.com`.
- Android gesture detection depends on real multi-touch hardware behavior and may vary across custom OEM touch drivers; test on a physical Android device before daily use.
- Formula Sheet content is a curated study reference and is **not** claimed to be officially endorsed by any examination board.
- APK compilation requires local Android SDK/Gradle tooling.

## 19. Future Roadmap

- Additional subjects (Chemistry, ICT, Vector Calculus) and expanded chapter coverage.
- Personal study notes attached to individual formulas (stored locally).
- Export/import JSON backup for bookmarks and notes.
- Additional accessibility themes and font size scaling.
- Optional Jetpack DataStore migration for Android preferences.
