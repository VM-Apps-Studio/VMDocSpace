package __PACKAGE__;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * VM Apps Studio Hybrid In-App Auto-Update checker for VMDocSpace.
 * Stores downloaded APKs in filesDir/updates/, cleans old APKs, and reports live download progress.
 */
public final class AppUpdateChecker {

    public static final String APP_KEY = "VMDocSpace";
    public static final String MANIFEST_URL =
            "https://raw.githubusercontent.com/VM-Apps-Studio/vm-app-releases/main/versions.json";

    public static final class UpdateInfo {
        public final boolean updateAvailable;
        public final long currentVersionCode;
        public final String currentVersionName;
        public final long latestVersionCode;
        public final String latestVersionName;
        public final String downloadUrl;
        public final String notes;

        UpdateInfo(
                boolean updateAvailable,
                long currentVersionCode,
                String currentVersionName,
                long latestVersionCode,
                String latestVersionName,
                String downloadUrl,
                String notes) {
            this.updateAvailable = updateAvailable;
            this.currentVersionCode = currentVersionCode;
            this.currentVersionName = currentVersionName;
            this.latestVersionCode = latestVersionCode;
            this.latestVersionName = latestVersionName;
            this.downloadUrl = downloadUrl;
            this.notes = notes;
        }
    }

    public interface UpdateCallback {
        void onResult(UpdateInfo info);
        void onError(String message);
    }

    public interface InstallCallback {
        void onProgress(int percent, long downloadedBytes, long totalBytes);
        void onStarted();
        void onPermissionRequired();
        void onError(String message);
    }

    private AppUpdateChecker() {}

    public static long getCurrentVersionCode(Context context) {
        try {
            PackageInfo pi = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return pi.getLongVersionCode();
            }
            return pi.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return 0L;
        }
    }

    public static String getCurrentVersionName(Context context) {
        try {
            PackageInfo pi = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return pi.versionName == null ? "" : pi.versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "";
        }
    }

    public static void checkForUpdates(Context context, UpdateCallback callback) {
        final Context appCtx = context.getApplicationContext();
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(MANIFEST_URL + "?t=" + System.currentTimeMillis());
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);
                conn.setRequestProperty("Cache-Control", "no-cache");
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    callback.onError("HTTP " + code);
                    return;
                }
                StringBuilder sb = new StringBuilder();
                try (BufferedReader br = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) {
                        sb.append(line);
                    }
                }
                JSONObject root = new JSONObject(sb.toString());
                JSONObject app = root.optJSONObject(APP_KEY);
                if (app == null && root.has("apps")) {
                    JSONObject apps = root.optJSONObject("apps");
                    if (apps != null) app = apps.optJSONObject(APP_KEY);
                }
                if (app == null) {
                    callback.onError("No entry found for " + APP_KEY);
                    return;
                }
                long currentCode = getCurrentVersionCode(appCtx);
                String currentName = getCurrentVersionName(appCtx);
                long latestCode = app.optLong("versionCode", 0L);
                String latestName = app.optString("versionName", "");
                String downloadUrl = app.optString("apkUrl", "");
                if (downloadUrl.isEmpty()) downloadUrl = app.optString("downloadUrl", "");
                String notes = app.optString("releaseNotes", "");
                if (notes.isEmpty()) notes = app.optString("notes", "");
                boolean available = latestCode > currentCode && !downloadUrl.isEmpty();
                callback.onResult(new UpdateInfo(
                        available, currentCode, currentName, latestCode, latestName, downloadUrl, notes));
            } catch (Exception e) {
                String msg = e.getMessage();
                callback.onError(msg == null || msg.isEmpty() ? "Network error" : msg);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    public static void downloadAndInstall(
            Activity activity, String downloadUrl, String fileName, InstallCallback callback) {
        if (activity == null || downloadUrl == null || downloadUrl.isEmpty()) {
            callback.onError("Invalid download URL");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !activity.getPackageManager().canRequestPackageInstalls()) {
            Intent perm = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName()));
            perm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(perm);
            callback.onPermissionRequired();
            return;
        }
        final Context appCtx = activity.getApplicationContext();
        final String safeName = (fileName == null || fileName.isEmpty()) ? APP_KEY + "-update.apk" : fileName;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                File dir = new File(appCtx.getFilesDir(), "updates");
                if (!dir.exists()) dir.mkdirs();
                File[] oldFiles = dir.listFiles();
                if (oldFiles != null) {
                    for (File f : oldFiles) {
                        f.delete();
                    }
                }
                File apk = new File(dir, safeName);

                URL url = new URL(downloadUrl);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    callback.onError("HTTP " + code);
                    return;
                }
                long total = conn.getContentLengthLong();
                long downloaded = 0L;
                int lastPct = -1;
                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        downloaded += n;
                        if (total > 0) {
                            int pct = (int) Math.min(100L, (downloaded * 100L) / total);
                            if (pct != lastPct) {
                                lastPct = pct;
                                callback.onProgress(pct, downloaded, total);
                            }
                        }
                    }
                }
                Uri uri = FileProvider.getUriForFile(
                        appCtx, appCtx.getPackageName() + ".fileprovider", apk);
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(uri, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                appCtx.startActivity(install);
                callback.onStarted();
            } catch (Exception e) {
                String msg = e.getMessage();
                callback.onError(msg == null || msg.isEmpty() ? "Download failed" : msg);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }
}
