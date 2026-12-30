package com.gapox.calismatakibi;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Ana ekran widget'ı: bugünkü dersler, canlı sayaç, hedef, en yakın sınav. Bilgiyi uygulamadaki sayfa verir (Bridge.widget). */
public class Wdg extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int i : ids) one(c, m, i); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { one(c, m, id); }

    static void all(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c); if (m == null) return;
        for (int i : m.getAppWidgetIds(new ComponentName(c, Wdg.class))) one(c, m, i);
    }
    static void one(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o == null ? 0 : o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        try { m.updateAppWidget(id, build(c, w > 0 ? w : 300, h > 0 ? h : 130)); } catch (Exception e) { }
    }
    static boolean canPin(Context c) { AppWidgetManager m = AppWidgetManager.getInstance(c); return m != null && m.isRequestPinAppWidgetSupported(); }
    static boolean pin(Context c) { try { return AppWidgetManager.getInstance(c).requestPinAppWidget(new ComponentName(c, Wdg.class), null, null); } catch (Exception e) { return false; } }

    static String sure(long dk) { long h = dk / 60, r = dk % 60; return h > 0 ? (r > 0 ? h + " sa " + r + " dk" : h + " sa") : r + " dk"; }
    static String saat(long ms) { long s = ms / 1000; return s >= 3600 ? String.format(Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) : String.format(Locale.US, "%02d:%02d", s / 60, s % 60); }
    static int renk(String s) { try { return Color.parseColor(s); } catch (Exception e) { return 0xFF8B93A7; } }
    static PendingIntent ac(Context c, String is, int n) {
        Intent i = new Intent(c, Main.class).setAction("widget." + is).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (!is.isEmpty()) i.putExtra("is", is);
        return PendingIntent.getActivity(c, n, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews build(Context c, int w, int h) {
        SharedPreferences p = c.getSharedPreferences("ayar", Context.MODE_PRIVATE);
        JSONObject o; try { o = new JSONObject(p.getString("wd", "{}")); } catch (Exception e) { o = new JSONObject(); }
        long now = System.currentTimeMillis(), el = SystemClock.elapsedRealtime(), at = p.getLong("wdAt", 0);
        boolean bugun = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now)).equals(o.optString("d")), bos = at == 0;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.w);
        JSONObject t = o.optJSONObject("t");
        long tb = bugun ? o.optLong("b") * 60000 : 0, g = Math.max(1, o.optLong("g", 300)), top = tb;
        boolean akar = t != null && t.optLong("p") == 0;
        // sayaç
        String ders = t != null ? t.optString("n") : bos ? "Çalışma takibi" : "Bugün";
        v.setTextViewText(R.id.ders, t != null && !akar ? ders + " · durdu" : ders);
        v.setInt(R.id.dot, "setColorFilter", t != null ? renk(t.optString("c")) : bos ? 0xFF8B93A7 : 0xFFFFFFFF);
        float yazi = w < 210 ? 24 : w < 250 ? 28 : 34; v.setTextViewTextSize(R.id.say, TypedValue.COMPLEX_UNIT_SP, yazi); v.setTextViewTextSize(R.id.dur, TypedValue.COMPLEX_UNIT_SP, yazi);
        v.setViewVisibility(R.id.say, akar ? View.VISIBLE : View.GONE); v.setViewVisibility(R.id.dur, akar ? View.GONE : View.VISIBLE);
        if (akar) {
            long s = Math.max(0, now - t.optLong("s"));
            v.setChronometer(R.id.say, el - s, null, true);
            if (t.optInt("q") == 1 && bugun) top += s;
        } else {
            v.setChronometer(R.id.say, el, null, false);
            if (t != null && t.optInt("q") == 1 && bugun) top += t.optLong("p");
            v.setTextViewText(R.id.dur, t != null ? saat(t.optLong("p")) : sure(top / 60000));
            v.setTextColor(R.id.dur, t != null ? 0xFFFFC35C : 0xFFFFFFFF);
        }
        v.setImageViewResource(R.id.bas, akar ? R.drawable.w_pause : R.drawable.w_play);
        v.setContentDescription(R.id.bas, akar ? "Süreyi durdur" : t != null ? "Süreye devam et" : o.optString("s", "Ders") + " süresini başlat");
        v.setOnClickPendingIntent(R.id.bas, ac(c, "dur", 1));
        v.setOnClickPendingIntent(R.id.not, ac(c, "not", 2));
        v.setOnClickPendingIntent(R.id.w, ac(c, "", 3));
        v.setViewVisibility(R.id.not, w < 220 ? View.GONE : View.VISIBLE);
        // bugün ve hedef
        String zaman = at > 0 && now - at > 45 * 60000L ? new SimpleDateFormat("HH:mm", Locale.US).format(new Date(at)) : null;
        v.setTextViewText(R.id.top, bos ? "Uygulamayı bir kez aç, bilgiler gelsin" : (t != null ? "Bugün " + sure(top / 60000) + " / " + sure(g) : "Hedef " + sure(g) + (w >= 300 ? " · sıradaki " + o.optString("s", "Ders") : "")) + (zaman != null && w >= 300 ? " · son bilgi " + zaman : ""));
        v.setViewVisibility(R.id.alt, h < 100 ? View.GONE : View.VISIBLE);
        v.setProgressBar(R.id.hed, 1000, (int) Math.min(1000, top * 1000 / (g * 60000)), false);
        if (Build.VERSION.SDK_INT >= 31) v.setColorStateList(R.id.hed, "setProgressTintList", ColorStateList.valueOf(top >= g * 60000 ? 0xFF4CD07D : t != null ? renk(t.optString("c")) : 0xFFFFFFFF));
        // en yakın sınav
        JSONObject x = o.optJSONObject("x"); String sin = "";
        if (x != null && w >= 260) {
            Calendar a = Calendar.getInstance(), b = Calendar.getInstance(); b.setTimeInMillis(x.optLong("t"));
            for (Calendar k : new Calendar[]{a, b}) { k.set(Calendar.HOUR_OF_DAY, 12); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0); }
            long gun = Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / 86400000.0);
            if (x.optLong("t") > now) sin = x.optString("n") + (gun <= 0 ? " sınavı bugün" : gun == 1 ? " sınavı yarın" : " sınavı " + gun + " gün");
        }
        v.setTextViewText(R.id.sin, sin); v.setViewVisibility(R.id.sin, sin.isEmpty() ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.hed, h < 108 ? View.GONE : View.VISIBLE);
        // bugünkü dersler
        v.removeAllViews(R.id.rows); JSONArray l = bugun ? o.optJSONArray("l") : null;
        int n = Math.min(8, (h - 124) / 27), k = l == null ? 0 : l.length();
        for (int i = 0; i < Math.min(n, k); i++) {
            JSONObject r = l.optJSONObject(i); if (r == null) continue;
            RemoteViews q = new RemoteViews(c.getPackageName(), R.layout.w_r);
            boolean son = i == n - 1 && k > n; long m = r.optLong("m"); if (son) for (int j = i + 1; j < k; j++) m += l.optJSONObject(j).optLong("m");
            q.setTextViewText(R.id.rn, son ? "Diğer " + (k - i) + " ders" : r.optString("n")); q.setTextViewText(R.id.rm, sure(m));
            q.setInt(R.id.rd, "setColorFilter", son ? 0xFF8B93A7 : renk(r.optString("c")));
            v.addView(R.id.rows, q);
        }
        return v;
    }
}
