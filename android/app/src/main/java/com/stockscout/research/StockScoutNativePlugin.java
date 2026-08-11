package com.stockscout.research;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.text.TextUtils;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Hands Adobe Stock URLs off to a real browser app, and receives contributor
 * links shared into StockScout.
 *
 * Deliberately not Custom Tabs: browser extensions do not run inside a Custom
 * Tab, and extension support is the whole reason the user browses Adobe Stock
 * in Quetta rather than Chrome.
 */
@CapacitorPlugin(name = "StockScoutNative")
public class StockScoutNativePlugin extends Plugin {

    /** Probe URL used only to ask the system which apps can open web links. */
    private static final Uri PROBE_URI = Uri.parse("https://stock.adobe.com/");

    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");

    /** The system's "pick an app" activity, which is not itself a browser. */
    private static final String RESOLVER_PACKAGE = "android";

    private String pendingSharedUrl = null;

    @Override
    public void load() {
        // The app may have been launched cold by a share; capture that intent.
        pendingSharedUrl = extractUrl(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String url = extractUrl(intent);
        if (url == null) {
            return;
        }
        pendingSharedUrl = url;

        JSObject data = new JSObject();
        data.put("url", url);
        notifyListeners("sharedUrl", data);
    }

    /* ───────────────────────────── Share intake ───────────────────────────── */

    @PluginMethod
    public void consumeSharedUrl(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("url", pendingSharedUrl != null ? pendingSharedUrl : JSONObject.NULL);
        // Consumed once, so a resume doesn't re-apply a stale link.
        pendingSharedUrl = null;
        call.resolve(ret);
    }

    private String extractUrl(Intent intent) {
        if (intent == null) {
            return null;
        }
        String action = intent.getAction();

        if (Intent.ACTION_SEND.equals(action)) {
            CharSequence extra = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            return extra != null ? firstUrlIn(extra.toString()) : null;
        }
        if (Intent.ACTION_VIEW.equals(action)) {
            Uri data = intent.getData();
            return data != null ? data.toString() : null;
        }
        return null;
    }

    /** Share text is often "Some title https://stock.adobe.com/..." — take the URL. */
    private String firstUrlIn(String text) {
        if (TextUtils.isEmpty(text)) {
            return null;
        }
        Matcher matcher = URL_PATTERN.matcher(text);
        return matcher.find() ? matcher.group() : null;
    }

    /* ──────────────────────────── Browser handling ────────────────────────── */

    @PluginMethod
    public void listBrowsers(PluginCall call) {
        PackageManager pm = getContext().getPackageManager();
        Intent probe = browserIntent(PROBE_URI);

        String defaultPackage = null;
        ResolveInfo defaultInfo = pm.resolveActivity(probe, PackageManager.MATCH_DEFAULT_ONLY);
        if (defaultInfo != null
                && defaultInfo.activityInfo != null
                && !RESOLVER_PACKAGE.equals(defaultInfo.activityInfo.packageName)) {
            defaultPackage = defaultInfo.activityInfo.packageName;
        }

        List<ResolveInfo> matches = pm.queryIntentActivities(probe, PackageManager.MATCH_ALL);
        Set<String> seen = new HashSet<>();
        List<JSObject> found = new ArrayList<>();

        for (ResolveInfo info : matches) {
            if (info.activityInfo == null) {
                continue;
            }
            String packageName = info.activityInfo.packageName;
            if (packageName == null
                    || RESOLVER_PACKAGE.equals(packageName)
                    || packageName.equals(getContext().getPackageName())
                    || !seen.add(packageName)) {
                continue;
            }

            JSObject browser = new JSObject();
            browser.put("packageName", packageName);
            browser.put("label", String.valueOf(info.loadLabel(pm)));
            browser.put("isDefault", packageName.equals(defaultPackage));
            found.add(browser);
        }

        JSArray browsers = new JSArray();
        for (JSObject browser : found) {
            browsers.put(browser);
        }

        JSObject ret = new JSObject();
        ret.put("browsers", browsers);
        call.resolve(ret);
    }

    @PluginMethod
    public void openInBrowser(PluginCall call) {
        String url = call.getString("url");
        if (TextUtils.isEmpty(url)) {
            call.reject("A url is required.");
            return;
        }

        Uri uri = Uri.parse(url);
        String requestedPackage = call.getString("packageName");
        boolean hadPreference = !TextUtils.isEmpty(requestedPackage);

        String usedPackage = null;

        if (hadPreference) {
            Intent direct = browserIntent(uri);
            direct.setPackage(requestedPackage);
            if (startSafely(direct)) {
                usedPackage = requestedPackage;
            }
        }

        boolean fellBack = false;
        if (usedPackage == null) {
            // No preference, or the preferred browser is gone/disabled.
            if (!startSafely(browserIntent(uri))) {
                call.reject("No app on this device can open web links.");
                return;
            }
            fellBack = hadPreference;
        }

        JSObject ret = new JSObject();
        ret.put("opened", true);
        ret.put("usedPackage", usedPackage != null ? usedPackage : JSONObject.NULL);
        ret.put("fellBack", fellBack);
        call.resolve(ret);
    }

    private Intent browserIntent(Uri uri) {
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        // CATEGORY_BROWSABLE keeps this matching the <queries> declaration in
        // the manifest, without which Android 11+ reports zero browsers.
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return intent;
    }

    private boolean startSafely(Intent intent) {
        try {
            getContext().startActivity(intent);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
