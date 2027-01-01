// Run after `npx cap add android`. Adds "Open with" / "Share" support, the native file plugin,
// full-screen reading control and the app icon to the generated Android project.
// Safe to run more than once.
import fs from "fs";
import path from "path";

const root = process.cwd();
const android = path.join(root, "android");
if (!fs.existsSync(android)) {
  console.error("android/ folder not found. Run `npx cap add android` first.");
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(path.join(root, "capacitor.config.json"), "utf8"));
const pkg = cfg.appId;

// 1. Java sources
const javaDir = path.join(android, "app/src/main/java", ...pkg.split("."));
fs.mkdirSync(javaDir, { recursive: true });
for (const f of ["MainActivity.java", "FileIntentPlugin.java", "AppUpdateChecker.java"]) {
  const src = fs.readFileSync(path.join(root, "android-native", f), "utf8").replaceAll("__PACKAGE__", pkg);
  fs.writeFileSync(path.join(javaDir, f), src);
}

// 2. Manifest: intent filters for "Open with" and "Share"
const manPath = path.join(android, "app/src/main/AndroidManifest.xml");
let man = fs.readFileSync(manPath, "utf8");
const MARK = "<!-- VMDocSpace file filters -->";
if (!man.includes(MARK)) {
  const mimes = [
    "application/pdf", "text/markdown", "text/x-markdown", "text/plain", "text/csv", "text/comma-separated-values",
    "text/tab-separated-values", "application/json", "text/html", "text/xml", "application/xml", "text/css",
    "text/javascript", "application/javascript", "application/x-javascript", "text/x-python", "text/x-sql",
    "application/x-yaml", "text/yaml", "text/x-yaml", "application/x-sh",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel",
    "image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml", "image/bmp",
  ];
  const exts = ["md", "markdown", "mdown", "txt", "csv", "tsv", "json", "yaml", "yml", "log", "docx", "xlsx", "xls", "pptx", "pdf"];
  const mimeData = mimes.map((m) => `            <data android:mimeType="${m}" />`).join("\n");
  const pathData = exts
    .flatMap((e) => [0, 1, 2, 3].map((n) => `            <data android:pathPattern="${".*\\\\.".repeat(n)}.*\\\\.${e}" />`))
    .join("\n");
  const block = `
        ${MARK}
        <intent-filter>
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <data android:scheme="content" />
${mimeData}
        </intent-filter>
        <intent-filter>
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <data android:scheme="content" />
            <data android:mimeType="*/*" />
${pathData}
        </intent-filter>
        <intent-filter>
            <action android:name="android.intent.action.SEND" />
            <action android:name="android.intent.action.SEND_MULTIPLE" />
            <category android:name="android.intent.category.DEFAULT" />
${mimeData}
        </intent-filter>
`;
  const i = man.indexOf("</activity>");
  if (i < 0) throw new Error("Could not find </activity> in AndroidManifest.xml");
  man = man.slice(0, i) + block + "        " + man.slice(i);
}
if (!/android:launchMode=/.test(man)) {
  man = man.replace(/(<activity\b)/, '$1 android:launchMode="singleTask"');
}
if (!/android:windowSoftInputMode=/.test(man)) {
  man = man.replace(/(<activity\b)/, '$1 android:windowSoftInputMode="adjustResize"');
}
// 2b. Ensure INTERNET and REQUEST_INSTALL_PACKAGES permissions for in-app updates
for (const perm of ["android.permission.INTERNET", "android.permission.REQUEST_INSTALL_PACKAGES"]) {
  if (!man.includes(perm)) {
    man = man.replace(/<application\b/, `<uses-permission android:name="${perm}" />\n    <application`);
  }
}
if (!/android:usesCleartextTraffic=/.test(man)) {
  man = man.replace(/<application\b/, '<application android:usesCleartextTraffic="false"');
} else {
  man = man.replace(/android:usesCleartextTraffic="true"/, 'android:usesCleartextTraffic="false"');
}
if (!/android:allowBackup=/.test(man)) {
  man = man.replace(/<application\b/, '<application android:allowBackup="false"');
} else {
  man = man.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
}
fs.writeFileSync(manPath, man);

// 2c. Ensure FileProvider exposes cache/updates/ for APK installer
const fpPath = path.join(android, "app/src/main/res/xml/file_paths.xml");
if (fs.existsSync(fpPath)) {
  let fp = fs.readFileSync(fpPath, "utf8");
  if (!fp.includes('name="vmds_updates_files"')) {
    fp = fp.replace("</paths>", '    <files-path name="vmds_updates_files" path="updates/" />\n</paths>');
    fs.writeFileSync(fpPath, fp);
  }
}

// 3. App icon (adaptive icon + legacy icons)
const resSrc = path.join(root, "android-res");
const resDst = path.join(android, "app/src/main/res");
const copyDir = (a, b) => {
  fs.mkdirSync(b, { recursive: true });
  for (const e of fs.readdirSync(a, { withFileTypes: true })) {
    const s = path.join(a, e.name), d = path.join(b, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
};
if (fs.existsSync(resSrc)) copyDir(resSrc, resDst);

// 4. Release & debug signing configs (uses GitHub Release secrets when present, else persistent fallback)
const ksSrc = path.join(root, "android-native/vmdocspace-debug.keystore");
const hasKs = fs.existsSync(ksSrc);
if (hasKs) fs.copyFileSync(ksSrc, path.join(android, "app/vmdocspace-debug.keystore"));
const relKsPath = path.join(android, "app/vmdocspace-release.keystore");
const hasRelKs = fs.existsSync(relKsPath);
const gradlePath = path.join(android, "app/build.gradle");
let gr = fs.readFileSync(gradlePath, "utf8");
if (!gr.includes("VMDS_SIGNING_CONFIGURED")) {
  // First inject signingConfig inside buildTypes { release { ... } } BEFORE adding signingConfigs { release { ... } }
  const btIdx = gr.indexOf("buildTypes");
  if (btIdx >= 0) {
    const beforeBt = gr.slice(0, btIdx);
    const fromBt = gr.slice(btIdx).replace(/(release\s*\{)/, `$1\n            debuggable false\n            signingConfig signingConfigs.release`);
    gr = beforeBt + fromBt;
  }
  const signingBlock = `
    // VMDS_SIGNING_CONFIGURED
    signingConfigs {
        debug {
            storeFile file("vmdocspace-debug.keystore")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
        release {
            def ksFile = (System.getenv("KEYSTORE_PATH") ?: "").trim() ?: "${hasRelKs ? "vmdocspace-release.keystore" : "vmdocspace-debug.keystore"}"
            storeFile file(ksFile)
            storePassword((System.getenv("KEYSTORE_PASSWORD") ?: "").trim() ?: "android")
            keyAlias((System.getenv("KEY_ALIAS") ?: "").trim() ?: "androiddebugkey")
            keyPassword((System.getenv("KEY_PASSWORD") ?: "").trim() ?: "android")
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }
    }`;
  gr = gr.replace(/(\nandroid\s*\{)/, `$1${signingBlock}`);
  fs.writeFileSync(gradlePath, gr);
}

// 5. Stamp versionCode & versionName dynamically (so auto-updater always sees newer builds)
const pkgJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const verName = process.env.APP_VERSION_NAME || pkgJson.version || "0.9.5";
const verCode = parseInt(process.env.APP_VERSION_CODE || String(100 + (parseInt(process.env.GITHUB_RUN_NUMBER || "0", 10) || 1)), 10);
gr = fs.readFileSync(gradlePath, "utf8");
if (/versionCode\s+\d+/.test(gr)) gr = gr.replace(/versionCode\s+\d+/, `versionCode ${verCode}`);
if (/versionName\s+"[^"]+"/.test(gr)) gr = gr.replace(/versionName\s+"[^"]+"/, `versionName "${verName}"`);
fs.writeFileSync(gradlePath, gr);
console.log(`VMDocSpace version stamped: v${verName} (versionCode ${verCode})`);

console.log("VMDocSpace Android patch applied for package " + pkg);
