package com.moodynight.tv;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class MainActivity extends Activity {
    private static final String TAG = "MoodyNightTV";
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + APP_HOST + "/receiver.html";
    private static final String STREMIO_PACKAGE = "com.stremio.one";
    // Asks the web app to close a panel, preview or detail page. It sets
    // window.__moodyBackHandled to true when it handled the press itself.
    private static final String BACK_REQUEST_SCRIPT =
        "(function () {"
            + " window.__moodyBackHandled = false;"
            + " window.dispatchEvent(new Event('moody-back-request'));"
            + " return window.__moodyBackHandled === true;"
            + " })()";
    private WebView webView;
    // Assets are pre-loaded here on the main thread, because reading from the
    // AssetManager on a background thread has failed on some TV WebViews.
    private final Map<String, byte[]> assetCache = new ConcurrentHashMap<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF0B1026);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setLoadsImagesAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        try { settings.setSafeBrowsingEnabled(false); } catch (Throwable ignored) { }

        webView.addJavascriptInterface(new TvBridge(), "MoodyTV");
        webView.setWebViewClient(new AssetClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                String failing = (request != null && request.getUrl() != null) ? request.getUrl().toString() : "unknown";
                int code = (error != null) ? error.getErrorCode() : 0;
                String desc = (error != null) ? error.getDescription().toString() : "";
                Log.w(TAG, "onReceivedError: " + failing + " code=" + code + " " + desc);
                Toast.makeText(MainActivity.this, "Error " + code + ": " + failing, Toast.LENGTH_LONG).show();
                super.onReceivedError(view, request, error);
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                Log.d(TAG, message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
                return true;
            }
        });
        setContentView(webView);

        preloadAssets("www");

        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(START_URL);
        }
    }

    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
        hideSystemBars();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("MoodyTV");
            webView.destroy();
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        webView.evaluateJavascript(BACK_REQUEST_SCRIPT, this::onBackRequestHandled);
    }

    private void onBackRequestHandled(String result) {
        boolean handledByPage = result != null && result.contains("true");
        if (handledByPage) return;
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    private class TvBridge {
        @JavascriptInterface
        public void openStremio(final String url) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    MainActivity.this.openStremio(url);
                }
            });
        }

        @JavascriptInterface
        public void showMessage(final String message) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    private void openStremio(String url) {
        if (url == null || !url.startsWith("stremio://")) return;
        PackageManager pm = getPackageManager();

        Intent deep = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        deep.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Intent toStremio = new Intent(deep);
        toStremio.setPackage(STREMIO_PACKAGE);

        Intent[] candidates = new Intent[] { toStremio, deep };
        for (Intent candidate : candidates) {
            if (candidate.resolveActivity(pm) == null) continue;
            try {
                startActivity(candidate);
                return;
            } catch (ActivityNotFoundException ignored) {
            } catch (SecurityException error) {
                Log.w(TAG, "Stremio deep link was refused", error);
            }
        }

        Intent launch = pm.getLaunchIntentForPackage(STREMIO_PACKAGE);
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                startActivity(launch);
                Toast.makeText(this, "Stremio opened its home screen. Open the title there.", Toast.LENGTH_LONG).show();
                return;
            } catch (ActivityNotFoundException ignored) {
            }
        }

        Toast.makeText(this, "Stremio is not installed on this TV. Install Stremio for Android TV, then try again.", Toast.LENGTH_LONG).show();
    }

    private void preloadAssets(String root) {
        // First try to read it as a file.
        try {
            InputStream in = getAssets().open(root);
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] c = new byte[8192];
            int r;
            while ((r = in.read(c)) != -1) buf.write(c, 0, r);
            in.close();
            assetCache.put(root, buf.toByteArray());
            return;
        } catch (IOException notAFile) {
            // Not a file: treat as a directory.
        }
        try {
            String[] entries = getAssets().list(root);
            if (entries == null) return;
            for (String name : entries) {
                String child = root.isEmpty() ? name : root + "/" + name;
                preloadAssets(child);
            }
        } catch (IOException error) {
            Log.w(TAG, "Could not list assets: " + root, error);
        }
    }

    private class AssetClient extends WebViewClient {
        // Serve bundled web assets. Override both the modern and the deprecated
        // entry points: some Android TV WebViews only call the deprecated one,
        // which left requests to fall through to the network and fail with
        // ERR_INVALID_RESPONSE.
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null) return null;
            return intercept(request.getUrl());
        }

        @Override
        @SuppressWarnings("deprecation")
        public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
            if (url == null) return null;
            Uri uri;
            try {
                uri = Uri.parse(url);
            } catch (Exception ignored) {
                return null;
            }
            return intercept(uri);
        }

        private WebResourceResponse intercept(Uri uri) {
            if (uri == null) return null;
            String host = uri.getHost();
            if (host != null && !host.equalsIgnoreCase(APP_HOST)) {
                Log.w(TAG, "Host mismatch, skipping: " + uri);
                return null;
            }
            Log.d(TAG, "Intercepting: " + uri);
            String path = uri.getPath();
            if (path == null || path.isEmpty()) path = "/receiver.html";
            // Normalize relative "./" segments and missing leading slash.
            while (path.startsWith("./")) path = path.substring(2);
            path = path.replace("/./", "/");
            if (!path.startsWith("/")) path = "/" + path;
            if ("/".equals(path)) path = "/receiver.html";
            if (path != null && path.startsWith("/receiver")) path = "/receiver.html";
            if (path.endsWith("/")) path = path + "index.html";
            if (path.contains("..")) return null;
            String assetKey = "www" + path;
            byte[] data = assetCache.get(assetKey);
            if (data == null) {
                // Cache miss: try reading directly from the AssetManager.
                try {
                    InputStream in = getAssets().open(assetKey);
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] c = new byte[8192];
                    int r;
                    while ((r = in.read(c)) != -1) buf.write(c, 0, r);
                    in.close();
                    data = buf.toByteArray();
                    assetCache.put(assetKey, data);
                } catch (IOException ignored) {
                    data = null;
                }
            }
            if (data != null) {
                String mime = mimeFor(path);
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                Map<String, String> headers = new java.util.HashMap<>();
                headers.put("Content-Type", mime + (charsetFor(path) != null ? "; charset=" + charsetFor(path) : ""));
                headers.put("Content-Length", String.valueOf(data.length));
                return new WebResourceResponse(mime, charsetFor(path), 200, "OK", headers, new ByteArrayInputStream(data));
            }
            Log.w(TAG, "Asset not in cache: " + assetKey);
            // Show the failing path on screen so it can be reported.
            final String missing = path;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(MainActivity.this, "Missing asset: " + missing, Toast.LENGTH_LONG).show();
                }
            });
            // Fall back to the receiver page so the load does not fail.
            byte[] fallbackData = assetCache.get("www/receiver.html");
            if (fallbackData != null) {
                Map<String, String> fbHeaders = new java.util.HashMap<>();
                fbHeaders.put("Content-Type", "text/html; charset=utf-8");
                fbHeaders.put("Content-Length", String.valueOf(fallbackData.length));
                return new WebResourceResponse("text/html", "utf-8", 200, "OK", fbHeaders, new ByteArrayInputStream(fallbackData));
            }
            return null;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String scheme = uri == null ? "" : uri.getScheme();
            if ("stremio".equals(scheme)) {
                openStremio(uri.toString());
                return true;
            }
            // Keep http(s) pages in this WebView. The Back button returns to the app.
            return !("http".equals(scheme) || "https".equals(scheme));
        }
    }

    private static String mimeFor(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    private static String charsetFor(String path) {
        String mime = mimeFor(path);
        if (mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.endsWith("svg+xml")) {
            return "utf-8";
        }
        return null;
    }
}
