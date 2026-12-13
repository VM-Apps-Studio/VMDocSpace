# VMDocSpace

A view-only, all-in-one file viewer for phones and desktops. No editing mode, no login, no upload: files are opened and processed on the device.

**Opens (version 0.3, stages 1 to 3):** Markdown (styled, code blocks with a copy button, table of contents, in-file search), PDF, TXT, code files (HTML, CSS, JS, TS, Python, C, C++, Java, SQL, SH, PHP, XML, YAML, LOG), CSV/TSV, JSON (tree and raw), images (JPG, PNG, WebP, GIF, SVG, BMP), Word (DOCX), Excel (XLSX/XLS), PowerPoint (PPTX).
**Also:** favorites, recent files (saved copies in IndexedDB), reading position, reading mode, font size, light/dark theme, English (default) and Hindi interface.

**Not built yet (stage 4):** ZIP viewing, folder browsing, file-name search and type filter, backup/restore, "Open with" / share target, "Erase all data" button.

## Project layout

```
index.html              page shell (all screens)
src/main.js             app start, screens, events
src/state.js            settings and shared state
src/i18n.js             English and Hindi strings
src/utils.js            helpers, icons, toast, copy button
src/storage.js          IndexedDB (saved copies, favorites, positions)
src/kinds.js            file type detection
src/toc.js, search.js   contents panel, in-file search
src/sample.js           built-in demo Markdown
src/viewers/            markdown, code/csv/json, image, pdf, office
src/styles/main.css     all styling (light and dark tokens)
public/                 manifest, service worker, icons
.github/workflows/      pages.yml (web) and android.yml (APK)
capacitor.config.json   Android wrapper settings
```

## Run on your computer

```
npm install
npm run dev
```

## Publish the web app (GitHub Pages)

1. Create a GitHub repository and push this folder to the `main` branch.
2. Repository Settings > Pages > Source: **GitHub Actions**.
3. The "Deploy web app" workflow builds and publishes it. Open the Pages link on your phone and use the browser menu "Add to Home screen" / "Install app".

## Get the Android APK (no Android Studio needed)

1. Push to `main` (or open the Actions tab > "Build Android APK" > Run workflow).
2. When it finishes, open the run and download the artifact **VMDocSpace-debug-apk**.
3. Unzip it, copy `app-debug.apk` to the phone, allow install from the file manager or browser, and install.

This is a debug-signed APK for personal use. For the Play Store you need a release build signed with your own key (keep the key file and password private, never commit them, and never lose them, because updates need the same key). The app icon is Capacitor's default until you replace it (for example with `@capacitor/assets`).

To build locally instead: `npm run android:add`, then `npm run android:sync`, then `npm run android:open` (needs Android Studio, JDK 17).

## Notes and limits

- Fonts load from Google Fonts when online and fall back to system fonts offline.
- Word, Excel and PowerPoint are shown best-effort: layout, fonts, charts, animations and macros are not reproduced.
- PDF search lists matching pages (no text highlight yet); no outline panel.
- This project was assembled without running `npm install` or a build in the authoring environment, so the first build is the first real test. If a step fails, copy the error message and fix from there.
