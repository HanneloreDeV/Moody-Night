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

        webView.addJavascriptInterface(new TvBridge(), "MoodyTV");
        webView.setWebViewClient(new AssetClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                Log.d(TAG, message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
                return true;
            }
        });
        setContentView(webView);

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
            if (host == null || !host.equalsIgnoreCase(APP_HOST)) {
                Log.w(TAG, "Host mismatch, skipping: " + uri);
                return null;
            }
            Log.d(TAG, "Intercepting: " + uri);
            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) path = "/receiver.html";
            if (path != null && path.startsWith("/receiver")) path = "/receiver.html";
            if (path.endsWith("/")) path = path + "index.html";
            if (path.contains("..")) return null;
            try {
                // Read the whole asset into memory first. Some Android TV WebViews
                // fail (ERR_INVALID_RESPONSE) when streaming directly from the
                // AssetManager on a background thread.
                InputStream stream = getAssets().open("www" + path);
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[8192];
                int read;
                while ((read = stream.read(chunk)) != -1) {
                    buffer.write(chunk, 0, read);
                }
                stream.close();
                String mime = mimeFor(path);
                if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
                return new WebResourceResponse(mime, charsetFor(path), new ByteArrayInputStream(buffer.toByteArray()));
            } catch (IOException error) {
                Log.w(TAG, "Asset not found: " + path, error);
                // Show the failing path on screen so it can be reported.
                final String missing = path;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(MainActivity.this, "Missing asset: " + missing, Toast.LENGTH_LONG).show();
                    }
                });
                // Never return a 404 for the main document: fall back to the
                // receiver page so the WebView does not fail the whole load.
                try {
                    InputStream fallback = getAssets().open("www/receiver.html");
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] c = new byte[8192];
                    int r;
                    while ((r = fallback.read(c)) != -1) buf.write(c, 0, r);
                    fallback.close();
                    return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(buf.toByteArray()));
                } catch (IOException ignored) {
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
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
