package __PACKAGE__;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.Window;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Receives files that other apps send to VMDocSpace ("Open with" and "Share"),
 * copies them into the app cache, and hands them to the web layer in chunks.
 * Also switches the Android system bars on and off for full-screen reading.
 */
@CapacitorPlugin(name = "FileIntent")
public class FileIntentPlugin extends Plugin {

    private static class Item {
        final Uri uri;
        final String mime;
        Item(Uri uri, String mime) { this.uri = uri; this.mime = mime; }
    }

    private static final List<Item> PENDING = new ArrayList<>();
    private static FileIntentPlugin instance;
    private final Map<String, File> cached = new HashMap<>();

    @Override
    public void load() {
        instance = this;
        // Remove leftovers from earlier runs.
        File dir = new File(getContext().getCacheDir(), "opened");
        File[] old = dir.listFiles();
        if (old != null) {
            for (File f : old) { f.delete(); }
        }
    }

    /** Called from MainActivity for the launch intent and for every new intent. */
    public static void handleIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
            uris.add(intent.getData());
            intent.setData(null);
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
            intent.removeExtra(Intent.EXTRA_STREAM);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) uris.addAll(list);
            intent.removeExtra(Intent.EXTRA_STREAM);
        }
        if (uris.isEmpty()) return;
        synchronized (PENDING) {
            for (Uri u : uris) PENDING.add(new Item(u, type));
        }
        if (instance != null) {
            instance.notifyListeners("filesPending", new JSObject());
        }
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        List<Item> items;
        synchronized (PENDING) {
            items = new ArrayList<>(PENDING);
            PENDING.clear();
        }
        JSArray out = new JSArray();
        for (Item it : items) {
            try {
                out.put(copyToCache(it));
            } catch (Exception e) {
                // Skip a file that cannot be read; the others still open.
            }
        }
        JSObject res = new JSObject();
        res.put("files", out);
        call.resolve(res);
    }

    private JSObject copyToCache(Item it) throws IOException {
        ContentResolver cr = getContext().getContentResolver();
        String name = displayName(cr, it.uri);
        String mime = cr.getType(it.uri);
        if (mime == null) mime = it.mime;
        if (mime == null) mime = "";
        File dir = new File(getContext().getCacheDir(), "opened");
        dir.mkdirs();
        String id = UUID.randomUUID().toString();
        File f = new File(dir, id);
        try (InputStream in = cr.openInputStream(it.uri); OutputStream os = new FileOutputStream(f)) {
            if (in == null) throw new IOException("no stream");
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) != -1) {
                os.write(buf, 0, n);
            }
        }
        cached.put(id, f);
        JSObject o = new JSObject();
        o.put("id", id);
        o.put("name", name);
        o.put("mime", mime);
        o.put("size", f.length());
        o.put("uri", it.uri.toString());
        return o;
    }

    private String displayName(ContentResolver cr, Uri uri) {
        String name = null;
        if ("content".equals(uri.getScheme())) {
            try (Cursor c = cr.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (idx >= 0) name = c.getString(idx);
                }
            } catch (Exception e) {
                // fall through to the path-based name
            }
        }
        if (name == null || name.isEmpty()) name = uri.getLastPathSegment();
        if (name == null || name.isEmpty()) name = "file";
        int slash = name.lastIndexOf('/');
        if (slash >= 0) name = name.substring(slash + 1);
        return name;
    }

    @PluginMethod
    public void readChunk(PluginCall call) {
        File f = cached.get(call.getString("id"));
        if (f == null) {
            call.reject("unknown file");
            return;
        }
        int offset = call.getInt("offset", 0);
        int length = call.getInt("length", 1048576);
        try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
            raf.seek(offset);
            byte[] b = new byte[length];
            int n = raf.read(b);
            if (n < 0) n = 0;
            JSObject res = new JSObject();
            res.put("data", Base64.encodeToString(b, 0, n, Base64.NO_WRAP));
            res.put("read", n);
            call.resolve(res);
        } catch (IOException e) {
            call.reject("read failed");
        }
    }

    @PluginMethod
    public void release(PluginCall call) {
        File f = cached.remove(call.getString("id"));
        if (f != null) f.delete();
        call.resolve();
    }

    @PluginMethod
    public void setImmersive(PluginCall call) {
        final boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            if (on) {
                c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsetsCompat.Type.systemBars());
            } else {
                c.show(WindowInsetsCompat.Type.systemBars());
            }
        });
        call.resolve();
    }

    // ---------- Android file picker, save dialog, folders and PDF printing ----------

    private void keepAccess(Uri u) {
        ContentResolver cr = getContext().getContentResolver();
        try {
            cr.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (Exception e) {
            try {
                cr.takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception e2) {
                // Some providers do not allow keeping access; the file still opens.
            }
        }
    }

    @PluginMethod
    public void pickFiles(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickFilesResult");
    }

    @ActivityCallback
    private void pickFilesResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        final List<Uri> uris = new ArrayList<>();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Intent d = result.getData();
            ClipData cd = d.getClipData();
            if (cd != null) {
                for (int k = 0; k < cd.getItemCount(); k++) uris.add(cd.getItemAt(k).getUri());
            } else if (d.getData() != null) {
                uris.add(d.getData());
            }
        }
        // Copying can take a while, so do it off the main thread.
        new Thread(() -> {
            JSArray out = new JSArray();
            for (Uri u : uris) {
                keepAccess(u);
                try {
                    out.put(copyToCache(new Item(u, null)));
                } catch (Exception e) {
                    // skip unreadable file
                }
            }
            JSObject res = new JSObject();
            res.put("files", out);
            call.resolve(res);
        }).start();
    }

    @PluginMethod
    public void openUri(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null) { call.reject("no uri"); return; }
        try {
            call.resolve(copyToCache(new Item(Uri.parse(uri), null)));
        } catch (Exception e) {
            call.reject("open failed");
        }
    }

    @PluginMethod
    public void createFile(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(call.getString("mime", "text/plain"));
        i.putExtra(Intent.EXTRA_TITLE, call.getString("name", "untitled.md"));
        startActivityForResult(call, i, "createFileResult");
    }

    @ActivityCallback
    private void createFileResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            Uri u = result.getData().getData();
            keepAccess(u);
            JSObject r = new JSObject();
            r.put("uri", u.toString());
            r.put("name", displayName(getContext().getContentResolver(), u));
            call.resolve(r);
        } else {
            call.reject("cancelled");
        }
    }

    @PluginMethod
    public void writeText(PluginCall call) {
        String uri = call.getString("uri");
        String text = call.getString("text");
        if (uri == null || text == null) { call.reject("bad arguments"); return; }
        try (OutputStream os = getContext().getContentResolver().openOutputStream(Uri.parse(uri), "wt")) {
            if (os == null) throw new IOException("no stream");
            os.write(text.getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (Exception e) {
            call.reject("write failed");
        }
    }

    @PluginMethod
    public void writeBase64(PluginCall call) {
        String uri = call.getString("uri");
        String data = call.getString("data");
        if (uri == null || data == null) { call.reject("bad arguments"); return; }
        try (OutputStream os = getContext().getContentResolver().openOutputStream(Uri.parse(uri), "wt")) {
            if (os == null) throw new IOException("no stream");
            os.write(Base64.decode(data, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("write failed");
        }
    }

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, i, "pickFolderResult");
    }

    @ActivityCallback
    private void pickFolderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null && result.getData().getData() != null) {
            Uri tree = result.getData().getData();
            keepAccess(tree);
            String docId = DocumentsContract.getTreeDocumentId(tree);
            Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, docId);
            JSObject r = new JSObject();
            r.put("uri", tree.toString());
            r.put("docId", docId);
            r.put("name", displayName(getContext().getContentResolver(), doc));
            call.resolve(r);
        } else {
            call.reject("cancelled");
        }
    }

    @PluginMethod
    public void listFolder(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null) { call.reject("no folder"); return; }
        Uri tree = Uri.parse(uri);
        String parent = call.getString("docId");
        if (parent == null) parent = DocumentsContract.getTreeDocumentId(tree);
        ContentResolver cr = getContext().getContentResolver();
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parent);
        JSArray items = new JSArray();
        try (Cursor c = cr.query(children, new String[]{
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE}, null, null, null)) {
            while (c != null && c.moveToNext()) {
                String id = c.getString(0);
                String mime = c.getString(2);
                JSObject o = new JSObject();
                o.put("docId", id);
                o.put("name", c.getString(1));
                o.put("mime", mime == null ? "" : mime);
                o.put("size", c.isNull(3) ? 0L : c.getLong(3));
                o.put("dir", DocumentsContract.Document.MIME_TYPE_DIR.equals(mime));
                o.put("uri", DocumentsContract.buildDocumentUriUsingTree(tree, id).toString());
                items.put(o);
            }
        } catch (Exception e) {
            call.reject("list failed");
            return;
        }
        JSObject res = new JSObject();
        res.put("items", items);
        call.resolve(res);
    }

    @PluginMethod
    public void createInFolder(PluginCall call) {
        String uri = call.getString("uri");
        String docId = call.getString("docId");
        String name = call.getString("name", "untitled.md");
        String mime = call.getString("mime", "text/plain");
        if (uri == null || docId == null) { call.reject("bad arguments"); return; }
        try {
            Uri tree = Uri.parse(uri);
            Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, docId);
            Uri created = DocumentsContract.createDocument(getContext().getContentResolver(), parent, mime, name);
            if (created == null) { call.reject("create failed"); return; }
            JSObject r = new JSObject();
            r.put("uri", created.toString());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("create failed");
        }
    }

    @PluginMethod
    public void checkForUpdates(PluginCall call) {
        AppUpdateChecker.checkForUpdates(getContext(), new AppUpdateChecker.UpdateCallback() {
            @Override
            public void onResult(AppUpdateChecker.UpdateInfo info) {
                JSObject r = new JSObject();
                r.put("updateAvailable", info.updateAvailable);
                r.put("currentVersionCode", info.currentVersionCode);
                r.put("currentVersionName", info.currentVersionName);
                r.put("latestVersionCode", info.latestVersionCode);
                r.put("latestVersionName", info.latestVersionName);
                r.put("downloadUrl", info.downloadUrl);
                r.put("notes", info.notes);
                call.resolve(r);
            }
            @Override
            public void onError(String message) {
                call.reject(message);
            }
        });
    }

    @PluginMethod
    public void installUpdate(PluginCall call) {
        String url = call.getString("downloadUrl");
        String fileName = call.getString("fileName", "VMDocSpace-update.apk");
        AppUpdateChecker.downloadAndInstall(getActivity(), url, fileName, new AppUpdateChecker.InstallCallback() {
            @Override
            public void onProgress(int percent, long downloadedBytes, long totalBytes) {
                JSObject p = new JSObject();
                p.put("percent", percent);
                p.put("downloaded", downloadedBytes);
                p.put("total", totalBytes);
                notifyListeners("updateProgress", p);
            }
            @Override
            public void onStarted() {
                JSObject r = new JSObject();
                r.put("status", "started");
                call.resolve(r);
            }
            @Override
            public void onPermissionRequired() {
                JSObject r = new JSObject();
                r.put("status", "permission_required");
                call.resolve(r);
            }
            @Override
            public void onError(String message) {
                call.reject(message);
            }
        });
    }

    @PluginMethod
    public void printPdf(PluginCall call) {
        final String title = call.getString("title", "VMDocSpace");
        getActivity().runOnUiThread(() -> {
            try {
                WebView wv = getBridge().getWebView();
                PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                PrintDocumentAdapter adapter = wv.createPrintDocumentAdapter(title);
                pm.print(title, adapter, new PrintAttributes.Builder().build());
                call.resolve();
            } catch (Exception e) {
                call.reject("print failed");
            }
        });
    }
}
