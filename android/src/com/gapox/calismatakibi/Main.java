package com.gapox.calismatakibi;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.os.SystemClock;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Çalışma takibi, tablet ve telefon: Claude'daki ortak sayfayı ya da "Claude olmadan" sürümünü tam ekran açar. */
public class Main extends Activity {
    static final String TRACKER = "https://claude.ai/artifact/P1ypESeJPbeoFccmHtFyMP";
    static final String HOST = "appassets.androidplatform.net";
    static final String LOCAL = "https://" + HOST + "/local.html", CHOOSE = "https://" + HOST + "/choose.html";
    static final String REPO = "https://raw.githubusercontent.com/gapox12/calisma-takibi/main/";
    static final Pattern INSIDE = Pattern.compile("^https://([a-z0-9-]+\\.)*(claude\\.ai|anthropic\\.com|google\\.com|googleusercontent\\.com|gstatic\\.com|apple\\.com|claudeusercontent\\.com)(/|$|\\?).*", Pattern.CASE_INSENSITIVE);
    static final Pattern NAME = Pattern.compile("[A-Za-z0-9._-]+\\.(html|mp3|png)");

    final Handler ui = new Handler(Looper.getMainLooper());
    final ExecutorService io = Executors.newSingleThreadExecutor();
    final Object dataLock = new Object();
    SharedPreferences prefs;
    FrameLayout root, popupBox;
    LinearLayout offline, loading;
    WebView web, popup;
    String mode;            // null, "claude", "local"
    String token;           // yalnızca programın kendi sayfaları bilir; kayıt dosyasına erişim bununla
    String clean = "";
    boolean resumed, timerOn, sawLogin, failed, inEditor;
    long escAt;
    ValueCallback<Uri[]> picking;
    int retries, missing;
    Runnable retry;
    AlertDialog menu;
    volatile String pend = ""; volatile long pendAt;   // widget düğmesinden gelen istek, sayfa alana kadar bekler

    int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("ayar", MODE_PRIVATE);
        mode = prefs.getString("mode", null);
        byte[] r = new byte[18]; new SecureRandom().nextBytes(r);
        token = Base64.encodeToString(r, Base64.NO_WRAP | Base64.URL_SAFE);
        try { clean = new String(readAll(getAssets().open("clean.js")), "UTF-8"); } catch (Exception e) { }
        try { if (cmp(new JSONObject(new String(readAll(getAssets().open("version.json")), "UTF-8")).getString("version"), prefs.getString("web", "0")) >= 0) prefs.edit().putString("web", "0").apply(); } catch (Exception e) { }  // APK daha yeniyse içindeki sayfayı kullan
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        insets(); bars();
        makeWeb(); makeOffline();
        if (b == null) want(getIntent());
        go();
        watchNet();
        ui.postDelayed(watchdog, 10000);
        ui.postDelayed(() -> checkUpdate(false), 8000);
    }

    // ---- pencere: tam ekran, klavye açılınca sayfa yukarı çekilir ----
    void insets() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, in) -> {
                Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                // klavye kapanınca sistem çubukları geri gelmesin
                if (!in.isVisible(WindowInsets.Type.ime()) && picking == null && in.isVisible(WindowInsets.Type.systemBars())) { ui.removeCallbacks(hideBars); ui.postDelayed(hideBars, 300); }
                return WindowInsets.CONSUMED;
            });
        } else root.setFitsSystemWindows(true);
    }
    @SuppressWarnings("deprecation") void bars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null && picking != null) c.show(WindowInsets.Type.systemBars()); // the file picker is on top: hiding the bars now would make it restart again and again
            else if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
        } else getWindow().getDecorView().setSystemUiVisibility(picking != null ? View.SYSTEM_UI_FLAG_VISIBLE : View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
    }
    final Runnable hideBars = this::bars;
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) { bars(); hizli(); } }
    /** Ekranı aynı çözünürlükteki en yüksek yenileme hızında tutar (ör. 120 Hz), sayfa hep o hızda çizilir. */
    void hizli() {
        try {
            android.view.Display d = getWindowManager().getDefaultDisplay(); android.view.Display.Mode c = d.getMode(), b = c;
            for (android.view.Display.Mode m : d.getSupportedModes()) if (m.getPhysicalWidth() == c.getPhysicalWidth() && m.getPhysicalHeight() == c.getPhysicalHeight() && m.getRefreshRate() > b.getRefreshRate() + .5f) b = m;
            enHz = Math.round(b.getRefreshRate());
            WindowManager.LayoutParams l = getWindow().getAttributes();
            if (l.preferredDisplayModeId != b.getModeId()) { l.preferredDisplayModeId = b.getModeId(); l.preferredRefreshRate = b.getRefreshRate(); getWindow().setAttributes(l); }
        } catch (Exception e) { }
        ui.removeCallbacks(oyla); ui.postDelayed(oyla, 400); ui.postDelayed(oyla, 2500);
    }
    /** Pencerenin kendi yüzeyine de en yüksek hızı ister: bazı tabletler yalnızca bunu dinler, durunca 60'a iner. */
    final Runnable oyla = this::oyver;
    void oyver() {
        if (Build.VERSION.SDK_INT < 30 || enHz < 61 || !resumed) return;
        try {
            Object vr = View.class.getMethod("getViewRootImpl").invoke(getWindow().getDecorView());
            java.lang.reflect.Field f = vr.getClass().getDeclaredField("mSurface"); f.setAccessible(true);
            android.view.Surface s = (android.view.Surface) f.get(vr);
            if (s == null || !s.isValid()) { oy = "yok"; return; }
            if (Build.VERSION.SDK_INT >= 31) s.setFrameRate(enHz, android.view.Surface.FRAME_RATE_COMPATIBILITY_DEFAULT, android.view.Surface.CHANGE_FRAME_RATE_ALWAYS);
            else s.setFrameRate(enHz, android.view.Surface.FRAME_RATE_COMPATIBILITY_DEFAULT);
            oy = "tamam";
        } catch (Throwable e) { oy = e.getClass().getSimpleName(); }
    }
    volatile String oy = "";
    volatile int enHz;
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); want(i); }
    void want(Intent i) {
        String s = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getStringExtra("is");
        if ("dur".equals(s) || "not".equals(s)) { pend = s; pendAt = System.currentTimeMillis(); i.removeExtra("is"); }
    }
    @Override protected void onResume() { super.onResume(); resumed = true; keepOn(); hizli(); }
    @Override protected void onPause() { super.onPause(); resumed = false; CookieManager.getInstance().flush(); }
    // sayfa arka planda da çalışır: doğa sesleri başka uygulamaya geçince kesilmez

    void keepOn() {
        boolean on = timerOn && prefs.getBoolean("acik", true);
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // ---- sayfa ----
    @SuppressLint("SetJavaScriptEnabled") void common(WebView w) {
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false); s.setTextZoom(100);
        s.setSupportMultipleWindows(true); s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
        w.setBackgroundColor(Color.BLACK);
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
    }
    void makeWeb() {
        web = new WebView(this); common(web);
        web.addJavascriptInterface(new Bridge(), "ctTab");
        web.setWebViewClient(new PageClient());
        web.setWebChromeClient(new WebChromeClient() {
            // sayfadaki "PDF ekle": tabletin dosya seçicisini açar
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb; bars(); String type = "*/*";
                if (p.getAcceptTypes() != null) for (String t : p.getAcceptTypes()) if (t != null && t.matches("[a-z]+/[A-Za-z0-9.+*-]+")) { type = t; break; }
                Intent it = Intent.createChooser(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), "Dosya seç");
                // çubuklar yerine otursun, seçici ondan sonra açılsın
                ui.postDelayed(() -> {
                    if (picking != cb) return;
                    try { startActivityForResult(it, 7); }
                    catch (Exception e) { picking = null; cb.onReceiveValue(null); bars(); toast("Dosya seçici açılamadı"); }
                }, 350);
                return true;
            }
            @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message msg) {
                if (!gesture) return false;
                closePopup();
                WebView w = new WebView(Main.this); common(w); w.setBackgroundColor(Color.WHITE); w.setWebViewClient(new PopupClient());
                w.setWebChromeClient(new WebChromeClient() { @Override public void onCloseWindow(WebView x) { closePopup(); } });
                popup = w;
                ((WebView.WebViewTransport) msg.obj).setWebView(w); msg.sendToTarget();
                return true;
            }
        });
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
    }
    @Override protected void onActivityResult(int q, int res, Intent d) {
        super.onActivityResult(q, res, d);
        if (q != 7 || picking == null) return;
        ValueCallback<Uri[]> cb = picking; picking = null; bars();
        cb.onReceiveValue(res == RESULT_OK && d != null && d.getData() != null ? new Uri[]{d.getData()} : null);
    }
    void go() {
        failed = false; missing = 0; editor(false);
        if (retry != null) { ui.removeCallbacks(retry); retry = null; }
        offline.setVisibility(View.GONE);
        loading.setVisibility("claude".equals(mode) ? View.VISIBLE : View.GONE);
        web.loadUrl("claude".equals(mode) ? TRACKER : "local".equals(mode) ? LOCAL : CHOOSE);
    }
    void setMode(String m) { mode = m; prefs.edit().putString("mode", m).apply(); retries = 0; timerOn = false; keepOn(); go(); }

    static boolean google(String u) { String h = Uri.parse(u).getHost(); return h != null && h.toLowerCase(Locale.ROOT).startsWith("accounts.google."); }
    void googleTip() {
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Google düğmesi burada çalışmaz")
            .setMessage("Google, uygulama içindeki sayfalarda girişe izin vermiyor. Bunun yerine e-posta kutusuna aynı Gmail adresini yazıp devam et. Aynı Claude hesabın açılır.\n\nGelen e-postadaki bağlantıyı telefonunda açarsan bir kod görürsün, onu buraya yaz.")
            .setPositiveButton("Tamam", null).show();
    }
    void external(String u) {
        if (u == null || !u.toLowerCase(Locale.ROOT).matches("^https?://.*")) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (Exception e) { toast("Bağlantıyı açacak bir uygulama bulunamadı"); }
    }
    void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    class PageClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            String u = q.getUrl().toString();
            if (!q.isForMainFrame()) return false;
            if (u.startsWith("https://" + HOST + "/")) return false;
            if (google(u)) { googleTip(); return true; }
            if (INSIDE.matcher(u).matches()) return false;
            external(u); return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return HOST.equals(q.getUrl().getHost()) ? serve(q) : null; }
        @Override public void doUpdateVisitedHistory(WebView v, String u, boolean re) {
            if (!"claude".equals(mode) || u == null || !u.startsWith("https://claude.ai/")) return;
            String p = Uri.parse(u).getPath(); if (p == null) p = "/";
            if (p.startsWith("/login") || p.startsWith("/magic-link")) sawLogin = true;
            else if (sawLogin && (p.equals("/") || p.equals("/new") || p.startsWith("/recents"))) { sawLogin = false; ui.post(Main.this::go); }  // giriş bitti: sohbet yerine uygulamayı aç
            else if (p.contains("/artifact/")) sawLogin = false;
        }
        @Override public void onPageFinished(WebView v, String u) {
            if (failed) return;
            loading.setVisibility(View.GONE);
            if ("claude".equals(mode) && u != null && u.startsWith("https://claude.ai/")) v.evaluateJavascript(clean, null);
            if (u != null && u.startsWith("https://" + HOST + "/")) v.clearHistory();
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
            if (!q.isForMainFrame()) return;
            failed = true; loading.setVisibility(View.GONE); offline.setVisibility(View.VISIBLE); retryLater();
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v != web) return true;
            root.removeView(web); web.destroy(); makeWeb(); ui.postDelayed(Main.this::go, 1000);
            return true;
        }
    }

    // ---- açılan pencereler: Claude'un kendi pencereleri içeride, YouTube gibi bağlantılar tarayıcıda ----
    class PopupClient extends WebViewClient {
        boolean decide(WebView v, String u) {
            if (u == null || u.startsWith("about:")) return false;
            if (google(u)) { v.stopLoading(); ui.post(() -> { closePopup(); googleTip(); }); return true; }
            if (!INSIDE.matcher(u).matches()) { v.stopLoading(); ui.post(() -> { closePopup(); external(u); }); return true; }
            showPopup(v); return false;
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return q.isForMainFrame() && decide(v, q.getUrl().toString()); }
        @Override public void onPageStarted(WebView v, String u, Bitmap f) { if (v == popup) decide(v, u); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { closePopup(); return true; }
    }
    void showPopup(WebView w) {
        if (popupBox != null || w != popup) return;
        popupBox = new FrameLayout(this); popupBox.setBackgroundColor(Color.BLACK);
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, -1); p.topMargin = dp(52);
        popupBox.addView(w, p);
        Button x = pill("Kapat"); x.setOnClickListener(v -> closePopup());
        FrameLayout.LayoutParams q = new FrameLayout.LayoutParams(-2, dp(40), Gravity.TOP | Gravity.END); q.setMargins(0, dp(6), dp(12), 0);
        popupBox.addView(x, q);
        root.addView(popupBox, new FrameLayout.LayoutParams(-1, -1));
    }
    void closePopup() {
        if (popupBox != null) { popupBox.removeAllViews(); root.removeView(popupBox); popupBox = null; }
        if (popup != null) { WebView w = popup; popup = null; w.stopLoading(); w.destroy(); }
    }
    Button pill(String t) {
        Button b = new Button(this); b.setText(t); b.setAllCaps(false); b.setTextColor(Color.WHITE); b.setTextSize(15);
        GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(20)); g.setColor(0x26FFFFFF); g.setStroke(dp(1), 0x44FFFFFF);
        b.setBackground(g); b.setPadding(dp(20), 0, dp(20), 0); b.setMinHeight(0); b.setStateListAnimator(null);
        return b;
    }

    // ---- bağlantı yoksa ----
    void makeOffline() {
        offline = new LinearLayout(this); offline.setOrientation(LinearLayout.VERTICAL); offline.setGravity(Gravity.CENTER); offline.setBackgroundColor(Color.BLACK); offline.setClickable(true); offline.setPadding(dp(24), dp(24), dp(24), dp(24));
        TextView h = new TextView(this); h.setText("Bağlantı yok"); h.setTextColor(Color.WHITE); h.setTextSize(24); h.setGravity(Gravity.CENTER);
        TextView t = new TextView(this); t.setText("İnternet gelince kendiliğinden açılacak. Çalışan sayaç durmaz, süre başlangıç saatinden hesaplanır."); t.setTextColor(0xB3FFFFFF); t.setTextSize(15); t.setGravity(Gravity.CENTER); t.setMaxWidth(dp(420)); t.setPadding(0, dp(8), 0, dp(20));
        Button b = pill("Tekrar dene"); b.setOnClickListener(v -> { retries = 0; go(); });
        offline.addView(h); offline.addView(t); offline.addView(b, new LinearLayout.LayoutParams(-2, dp(44)));
        offline.setVisibility(View.GONE);
        root.addView(offline, new FrameLayout.LayoutParams(-1, -1));
        // Claude sayfası açılırken
        loading = new LinearLayout(this); loading.setOrientation(LinearLayout.VERTICAL); loading.setGravity(Gravity.CENTER); loading.setBackgroundColor(Color.BLACK);
        ProgressBar p = new ProgressBar(this); p.setIndeterminateTintList(ColorStateList.valueOf(0xCCFFFFFF));
        TextView l = new TextView(this); l.setText("Açılıyor"); l.setTextColor(0xB3FFFFFF); l.setTextSize(15); l.setPadding(0, dp(12), 0, 0);
        loading.addView(p, new LinearLayout.LayoutParams(dp(36), dp(36))); loading.addView(l, new LinearLayout.LayoutParams(-2, -2));
        loading.setVisibility(View.GONE);
        root.addView(loading, new FrameLayout.LayoutParams(-1, -1));
    }
    void retryLater() {
        if (retry != null) return;
        long wait = Math.min(60000L, 3000L << Math.min(retries, 5)); retries++;
        retry = () -> { retry = null; go(); };
        ui.postDelayed(retry, wait);
    }
    void watchNet() {
        try {
            ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network n) { ui.postDelayed(() -> { if (failed && !isDestroyed()) go(); }, 800); }
            });
        } catch (Exception e) { }
    }
    // Claude sayfası açılıp uygulama 40 saniye görünmezse sayfayı yeniler (Windows programındaki gibi)
    final Runnable watchdog = new Runnable() {
        @Override public void run() {
            if (isDestroyed()) return;
            ui.postDelayed(this, 10000);
            if (!resumed || failed || !"claude".equals(mode)) { missing = 0; return; }
            web.evaluateJavascript("(()=>!/\\/artifact\\//.test(location.pathname)?2:[...document.querySelectorAll('iframe')].some(f=>/claudeusercontent\\.com/.test(f.src||'')&&!/_warmup/.test(f.src))?1:0)()", r -> {
                if (!"0".equals(r)) { if ("1".equals(r)) retries = 0; missing = 0; return; }
                if (++missing >= 4 && retries < 6) { missing = 0; retries++; go(); }
            });
        }
    };

    // ---- not açıkken: geri hareketi notu kapatır, kenardan kaydırma çizimi bölmez ----
    void editor(boolean on) {
        inEditor = on;
        if (Build.VERSION.SDK_INT >= 29) web.setSystemGestureExclusionRects(on ? java.util.Collections.singletonList(new Rect(0, 0, 10000, 10000)) : new ArrayList<Rect>());
    }

    // ---- geri tuşu: menü ----
    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if (popup != null) { closePopup(); return; }
        long now = SystemClock.uptimeMillis();
        if (inEditor && now - escAt > 2000) {
            escAt = now; web.requestFocus();
            web.dispatchKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE, 0));
            web.dispatchKeyEvent(new KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE, 0));
            return;
        }
        String u = web.getUrl();
        if ("claude".equals(mode) && !failed && u != null && !u.contains("/artifact/") && web.canGoBack()) { web.goBack(); return; }
        showMenu();
    }
    void showMenu() {
        if (menu != null && menu.isShowing()) return;
        List<String> t = new ArrayList<>(); List<Runnable> a = new ArrayList<>();
        t.add("Sayfayı yenile"); a.add(() -> { retries = 0; go(); });
        if ("claude".equals(mode)) {
            t.add("Kopyaladığım giriş bağlantısını aç"); a.add(this::pasteLogin);
            t.add("Claude olmadan kullan"); a.add(() -> setMode("local"));
        } else if ("local".equals(mode)) { t.add("Claude ile kullan"); a.add(() -> setMode("claude")); }
        boolean on = prefs.getBoolean("acik", true);
        t.add(on ? "Sayaç çalışırken ekran: açık kalıyor" : "Sayaç çalışırken ekran: kapanabilir"); a.add(() -> { prefs.edit().putBoolean("acik", !on).apply(); keepOn(); toast(on ? "Ekran artık kendi süresinde kapanır" : "Sayaç çalışırken ekran açık kalacak"); });
        if (Wdg.canPin(this)) { t.add("Ana ekrana widget ekle"); a.add(() -> { if (!Wdg.pin(this)) toast("Ana ekranda boş yere uzun basıp widget listesinden ekleyebilirsin"); }); }
        t.add("Güncellemeyi denetle"); a.add(() -> checkUpdate(true));
        t.add("Uygulamadan çık"); a.add(this::finishAndRemoveTask);
        menu = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Çalışma takibi " + version())
            .setItems(t.toArray(new String[0]), (d, i) -> a.get(i).run()).setNegativeButton("Kapat", null).create();
        menu.show();
    }
    void pasteLogin() {
        ClipboardManager c = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE); ClipData d = c == null ? null : c.getPrimaryClip();
        CharSequence s = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).coerceToText(this);
        String u = s == null ? "" : s.toString().trim();
        Uri q = Uri.parse(u); String h = q.getHost();
        if (!u.contains(" ") && "https".equals(q.getScheme()) && h != null && (h.equals("claude.ai") || h.endsWith(".claude.ai"))) { sawLogin = true; web.loadUrl(u); }
        else toast("Önce e-postadaki claude.ai giriş bağlantısına uzun basıp bağlantıyı kopyala");
    }
    String version() { try { PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0); return p.versionName; } catch (Exception e) { return ""; } }

    // ---- sayfadan gelen istekler ----
    class Bridge {
        /** Her sayfa çağırabilir: yalnızca "sayaç çalışıyor mu" bilgisi, ekranı açık tutmak için. */
        @JavascriptInterface public void awake(boolean on) { ui.post(() -> { timerOn = on; keepOn(); }); }
        /** Sayfanın yeni sürümü çıkmış: baştan yükle. */
        @JavascriptInterface public void reload() { ui.post(() -> { if ("claude".equals(mode)) { retries = 0; go(); } }); }
        /** Widget düğmesinden gelen istek: "dur" sayacı durdurur, sürdürür ya da başlatır; "not" notları açar. Bir kez verilir. */
        @JavascriptInterface public String action() { String s = pend; if (s.isEmpty()) return s; pend = ""; return System.currentTimeMillis() - pendAt < 90000 ? s : ""; }
        /** Ana ekran widget'ında görünecek özet. */
        @JavascriptInterface public void widget(String s) {
            if (s == null || s.length() > 8000) return;
            try { new JSONObject(s); } catch (Exception e) { return; }
            prefs.edit().putString("wd", s).putLong("wdAt", System.currentTimeMillis()).apply();
            ui.post(() -> Wdg.all(getApplicationContext()));
        }
        /** Ekranın şimdiki ve en yüksek yenileme hızı, ör. "120/120". */
        @JavascriptInterface public String hz() { try { return Math.round(getWindowManager().getDefaultDisplay().getRefreshRate()) + "/" + enHz; } catch (Exception e) { return ""; } }
        /** İstek ulaştı mı: "tamam" ya da hatanın adı. */
        @JavascriptInterface public String oy() { return oy; }
        /** Tabletin ekran ayarlarını açar. */
        @JavascriptInterface public void ekran() { ui.post(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_DISPLAY_SETTINGS)); } catch (Exception e) { } }); }
        /** Not sayfası açıldı ya da kapandı. */
        @JavascriptInterface public void editor(boolean on) { ui.post(() -> Main.this.editor(on)); }
        @JavascriptInterface public String load(String t) {
            if (!token.equals(t)) return "{}";
            synchronized (dataLock) { try { return new String(readAll(new FileInputStream(data())), "UTF-8"); } catch (Exception e) { return "{}"; } }
        }
        @JavascriptInterface public void save(String t, String s) {
            if (!token.equals(t) || s == null || s.length() > 30000000) return;
            try { new JSONObject(s); } catch (Exception e) { return; }
            synchronized (dataLock) {
                try {
                    File f = data(), tmp = new File(f.getPath() + ".tmp"), bk = new File(getFilesDir(), "yerel-veriler-yedek.json");
                    if (f.exists() && System.currentTimeMillis() - bk.lastModified() > 86400000L) write(bk, readAll(new FileInputStream(f)));  // günde bir yedek
                    write(tmp, s.getBytes("UTF-8"));
                    if (!tmp.renameTo(f)) throw new Exception("rename");
                } catch (Exception e) { ui.post(() -> toast("Kayıt yazılamadı")); }
            }
        }
        @JavascriptInterface public void setMode(String t, String m) { if (token.equals(t) && ("claude".equals(m) || "local".equals(m))) ui.post(() -> Main.this.setMode(m)); }
    }
    File data() { return new File(getFilesDir(), "yerel-veriler.json"); }

    // ---- uygulamanın kendi dosyaları (seçim ekranı, "Claude olmadan" sayfası, sesler) ----
    WebResourceResponse serve(WebResourceRequest q) {
        try {
            String n = q.getUrl().getPath(); n = n == null ? "" : n.substring(1);
            if (!NAME.matcher(n).matches()) throw new Exception();
            byte[] b; File w = new File(webDir(), n);
            b = readAll(w.isFile() ? new FileInputStream(w) : getAssets().open(n));
            String mime = n.endsWith(".html") ? "text/html" : n.endsWith(".mp3") ? "audio/mpeg" : "image/png";
            Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store");
            if (n.endsWith(".html")) {
                String head = "<head>\n<script>(function(){var n=window.ctTab,t=\"" + token + "\";window.ctLocal={load:function(){return n.load(t)},save:function(s){n.save(t,String(s))},setMode:function(m){n.setMode(t,m)}}})()</script>";
                b = new String(b, "UTF-8").replaceFirst("<head>", java.util.regex.Matcher.quoteReplacement(head)).getBytes("UTF-8");
            }
            return new WebResourceResponse(mime, n.endsWith(".html") ? "utf-8" : null, 200, "OK", h, new ByteArrayInputStream(b));
        } catch (Exception e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0])); }
    }
    File webDir() { return new File(getFilesDir(), "web/" + prefs.getString("web", "0")); }

    // ---- güncelleme: "Claude olmadan" sayfası kendiliğinden, uygulamanın kendisi (APK) sorarak ----
    int code() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }
    String webVersion() {
        String w = prefs.getString("web", "0"), a = "0";
        try { a = new JSONObject(new String(readAll(getAssets().open("version.json")), "UTF-8")).getString("version"); } catch (Exception e) { }
        return cmp(w, a) >= 0 && new File(webDir(), "local.html").isFile() ? w : a;
    }
    static int cmp(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < 3; i++) { int p = i < x.length ? Integer.parseInt(x[i]) : 0, q = i < y.length ? Integer.parseInt(y[i]) : 0; if (p != q) return p - q; }
        return 0;
    }
    void checkUpdate(boolean asked) {
        if (asked) toast("Denetleniyor…");
        io.execute(() -> {
            String res = null;
            try {
                JSONObject A = new JSONObject(new String(get(REPO + "update/android.json?t=" + System.currentTimeMillis()), "UTF-8"));
                String url = A.getString("url");
                if (A.getInt("versionCode") > code() && url.startsWith("https://github.com/gapox12/calisma-takibi/")) {
                    boolean later = !asked && prefs.getInt("sorulan", 0) == A.getInt("versionCode");
                    if (!later) ui.post(() -> offer(A.optInt("versionCode"), A.optString("versionName"), A.optString("notes"), url));
                    return;
                }
                res = "Uygulama güncel";
                if ("local".equals(mode)) {
                    JSONObject L = new JSONObject(new String(get(REPO + "update/latest.json?t=" + System.currentTimeMillis()), "UTF-8"));
                    String v = L.getString("version"), bn = L.getString("bundle");
                    if (v.matches("\\d+\\.\\d+\\.\\d+") && bn.matches("update/[A-Za-z0-9._-]+\\.json") && cmp(v, webVersion()) > 0) {
                        byte[] t = get(REPO + bn);
                        StringBuilder hx = new StringBuilder(); for (byte c : MessageDigest.getInstance("SHA-256").digest(t)) hx.append(String.format("%02x", c));
                        if (!hx.toString().equals(L.getString("sha256"))) throw new Exception("sha");
                        JSONObject F = new JSONObject(new String(t, "UTF-8")).getJSONObject("files");
                        File dir = new File(getFilesDir(), "web/" + v); dir.mkdirs();
                        for (java.util.Iterator<String> it = F.keys(); it.hasNext(); ) {
                            String n = it.next(); if (!n.equals("local.html") && !n.matches("snd-[a-z]+\\.mp3")) continue;
                            write(new File(dir, n), Base64.decode(F.getString(n), Base64.DEFAULT));
                        }
                        if (!new File(dir, "local.html").isFile()) throw new Exception("eksik");
                        String old = prefs.getString("web", "0"); prefs.edit().putString("web", v).commit();
                        if (!old.equals(v)) wipe(new File(getFilesDir(), "web/" + old));
                        res = null;
                        ui.post(() -> { if (asked) { go(); toast("Güncellendi: " + v); } else toast("Yeni sürüm hazır, bir sonraki açılışta gelir"); });
                    }
                }
            } catch (Exception e) { res = "Güncelleme denetlenemedi. İnternetini kontrol et."; }
            String r = res; if (asked && r != null) ui.post(() -> toast(r));
        });
    }
    void offer(int vc, String name, String notes, String url) {
        if (isFinishing() || isDestroyed()) return;
        prefs.edit().putInt("sorulan", vc).apply();
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert).setTitle("Yeni sürüm: " + name)
            .setMessage((notes.isEmpty() ? "" : notes + "\n\n") + "İndirince dosyaya dokunup kur. Girişin ve kayıtların silinmez.")
            .setPositiveButton("İndir", (d, i) -> external(url)).setNegativeButton("Sonra", null).show();
    }

    static byte[] get(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(15000); c.setReadTimeout(60000); c.setUseCaches(false);
        try { if (c.getResponseCode() != 200) throw new Exception("http " + c.getResponseCode()); return readAll(c.getInputStream()); } finally { c.disconnect(); }
    }
    static byte[] readAll(InputStream in) throws Exception {
        try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); return o.toByteArray(); } finally { in.close(); }
    }
    static void write(File f, byte[] b) throws Exception { try (FileOutputStream o = new FileOutputStream(f)) { o.write(b); o.getFD().sync(); } }
    static void wipe(File d) { File[] l = d.listFiles(); if (l != null) for (File f : l) f.delete(); d.delete(); }
}
