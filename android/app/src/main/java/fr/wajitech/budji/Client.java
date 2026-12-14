package fr.wajitech.budji;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Seul Budji reste dans la WebView ; le reste part dans le navigateur. */
final class Client extends WebViewClient {
    private final Runnable offline;
    private final Runnable loaded;

    Client(Runnable offline, Runnable loaded) {
        this.offline = offline;
        this.loaded = loaded;
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        loaded.run();
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri target = request.getUrl();
        if (Uri.parse(MainActivity.ORIGIN).getAuthority().equals(target.getAuthority())) return false;
        openOutside(view.getContext(), target);
        return true;
    }

    /** Serveur injoignable au chargement de la page : proposer de réessayer. */
    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (request.isForMainFrame()) offline.run();
    }

    static void openOutside(Context context, Uri target) {
        try {
            context.startActivity(new Intent(Intent.ACTION_VIEW, target));
        } catch (ActivityNotFoundException ignored) {
            // Aucune application pour ce lien.
        }
    }
}
