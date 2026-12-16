# VMDocSpace

A view-only, all-in-one file viewer for phones and desktops. No editing mode, no login, no upload: files are opened and processed on the device.

**Opens (version 0.9.1):** Markdown (styled, code blocks with a copy button, table of contents, in-file search), PDF, TXT, code files (HTML, CSS, JS, TS, Python, C, C++, Java, SQL, SH, PHP, XML, YAML, LOG), CSV/TSV, JSON (tree and raw), images (JPG, PNG, WebP, GIF, SVG, BMP), Word (DOCX), Excel (XLSX/XLS), PowerPoint (PPTX).
**Also:** app-style interface (bottom navigation, cards, bottom sheets), Settings with theme (System, Light, Dark, AMOLED), language (English default, Hindi), reading font presets (Classic, Book, Modern; Noto Sans/Serif Devanagari bundled offline), separate reading and code text sizes, line numbers, wrap long code lines, full-screen reading, storage info, clear saved files, erase all data, open source licenses. Favorites, recent files (saved copies in IndexedDB) and reading position.

**Android only:** VMDocSpace appears in the "Open with" list and in the Share menu for PDF, Markdown, text, Word, Excel, PowerPoint, CSV, JSON, code files and images (native code in `android-native/`, applied automatically by `scripts/patch-android.mjs`). Full-screen reading also hides the Android status and navigation bars (swipe from the edge to bring them back). The app icon is generated from `android-res/`.

**Editing (Markdown and text files):** switch between reading and editing with the pencil / book button. The editor is CodeMirror 6 (line numbers, Markdown colours, wrap, undo/redo, find) with a formatting bar above the keyboard (bold, italic, heading, strikethrough, bullet / numbered / task lists, link, code, quote, table, divider, indent, outdent, undo, redo) and a collapsible contents tree. Unsaved changes are kept as a draft and offered back the next time the file is opened. If typing misbehaves (for example with a Hindi keyboard), turn on Settings > Editing > "Use simple editor".

**Saving:** Save writes back to the same file when Android allows it (files opened with the app's own "Open file" button). Otherwise it asks where to save. "Save a copy" and "Save to a folder" are in the three-dot menu. "My folders" (Android only) lets you pick a folder once, then browse it, open files from it and save into it. In a normal browser, Save downloads a copy. Export PDF uses the Android print dialog (choose "Save as PDF") or the browser print dialog.

**Big files:** Markdown and Word render only what is near the screen; CSV and Excel sheets add rows in batches as you scroll, so large files open at once.

**Word contents:** built the way Word's Navigation pane does it, from paragraph styles (Heading 1 to 6, or any style that has an outline level). Bold lines are not treated as headings, so a document without heading styles has an empty contents list.

**Zoom:** pinch with two fingers in every kind of file (text reflows, tables and slides scale, images and PDF zoom). The contents drawer opens from the left.

**Office editing:** Word, Excel and PowerPoint files have the same pencil button. Word: the editing view looks like the document (headings, bold, tables); tap a paragraph to edit it, use Add below / Delete at the bottom. Excel: edit cell values (a changed cell becomes a plain value, formulas recalculate when opened in Excel). PowerPoint: edit the text already on each slide. Only the changed text is rewritten inside the file; layout, pictures, tables and charts are left as they are. Saving works like the text editor (same file when Android allows it, otherwise save a copy). Not supported: new slides, new sheets, formatting tools, charts.

**Not built yet:** ZIP viewing, file-name search and type filter, backup/restore.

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
src/native.js           bridge to the Android plugin (does nothing on the web)
src/editor/             editor (CodeMirror and simple text box) and formatting commands
src/toolbar.js, caps.js top bar built per mode and file type
src/save.js, folders.js saving and the My folders browser
src/viewers/            markdown, code/csv/json, image, pdf, office
android-native/         Java: MainActivity and FileIntentPlugin (Open with, Share, full screen)
android-res/            app icon files for Android
scripts/patch-android.mjs  adds the above to the generated android/ project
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

This is a debug-signed APK for personal use. It is signed with a fixed debug key (`android-native/vmdocspace-debug.keystore`, public on purpose, never use it for the Play Store), so each new APK installs over the previous one. If Android says "package conflicts with an existing package", the installed app was built before this key was added: uninstall it once, then install. For the Play Store you need a release build signed with your own key (keep the key file and password private, never commit them, and never lose them, because updates need the same key). 

To build locally instead: `npm run android:add`, then `npm run android:sync` (this also applies the patch), then `npm run android:open` (needs Android Studio, JDK 17).

### Testing "Open with"

1. Install the APK, then in a file manager tap a PDF, a `.md` file or a Word file and choose VMDocSpace (use "Just once" first).
2. Or open any file, tap Share, and pick VMDocSpace.
3. If the app does not appear for some file, tell me the file manager you used and the file type. Known limits: some file managers send `.md` files with an unusual type and only the file-name rules help (lower-case extensions only, such as `.md`, not `.MD`); Android 10 and later may refuse direct `file://` paths, content links work.

## Notes and limits

- Fonts are bundled through @fontsource packages, so they also work offline.
- Word, Excel and PowerPoint are shown best-effort: layout, fonts, charts, animations and macros are not reproduced.
- PDF search lists matching pages (no text highlight yet); no outline panel.
- The editor, toolbar, save, outline and settings were run in a headless browser with the simple editor; CodeMirror and every Android-only feature (file picker, save dialog, My folders, PDF print) were not run. The Java code was compile-checked only against simplified stand-ins for the Android and Capacitor APIs, never on a real device. This project was assembled without running `npm install` or a build in the authoring environment, so the first build is the first real test. If a step fails, copy the error message and fix from there.
