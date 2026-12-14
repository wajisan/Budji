package fr.wajitech.budji;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;

/** Coque WebView de Budji : un seul écran, aucune dépendance. Le site reste la source. */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://budji.wajitech.fr";
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.background));
        configure(web.getSettings());
        // Le cookie de session doit survivre à la fermeture de l'app.
        CookieManager.getInstance().setAcceptCookie(true);
        web.setWebViewClient(new Client(this::showOffline, () -> {}));
        // Nécessaire pour que confirm() et prompt() affichent leur boîte de dialogue.
        web.setWebChromeClient(new WebChromeClient());
        web.setDownloadListener((url, agent, disposition, mime, size) -> Client.openOutside(this, Uri.parse(url)));
        setContentView(padded(web));
        if (state == null || web.restoreState(state) == null) load();
    }

    private void configure(WebSettings settings) {
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setUserAgentString(settings.getUserAgentString() + " budji-android/" + versionName());
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            return "?";
        }
    }

    /** Le contenu s'arrête au-dessus des barres système et du clavier. */
    private View padded(View child) {
        FrameLayout root = new FrameLayout(this);
        root.addView(child);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
        return root;
    }

    private void load() {
        web.loadUrl(ORIGIN + "/");
    }

    private void showOffline() {
        new AlertDialog.Builder(this)
            .setMessage(R.string.offline)
            .setPositiveButton(R.string.retry, (dialog, which) -> load())
            .show();
    }

    @Override
    protected void onPause() {
        super.onPause();
        // Écrit tout de suite les cookies (session) sur le disque.
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }
}
