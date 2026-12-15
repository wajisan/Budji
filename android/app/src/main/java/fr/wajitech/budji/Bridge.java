package fr.wajitech.budji;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Exposé à la page sous window.budjiAndroid (src/shared/lib/saveFile.ts) : la WebView ne télécharge pas les URL blob:,
 * la page confie donc ses exports à la coque. Aucune permission : une app écrit librement ses propres fichiers dans
 * Téléchargements par MediaStore. Seul Budji s'affiche dans la WebView (Client), aucun autre site n'atteint ce pont.
 */
final class Bridge {
    private final Context context;
    private final Runnable saved;

    Bridge(Context context, Runnable saved) {
        this.context = context.getApplicationContext();
        this.saved = saved;
    }

    /** Appelé hors du fil principal. Faux si le fichier n'a pas pu être écrit. */
    @JavascriptInterface
    public boolean saveFile(String name, String mime, String text) {
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, name);
        values.put(MediaStore.Downloads.MIME_TYPE, mime);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri file = null;
        try {
            file = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (file == null) return false;
            try (OutputStream out = resolver.openOutputStream(file)) {
                if (out == null) throw new IOException("Fichier inaccessible");
                out.write(text.getBytes(StandardCharsets.UTF_8));
            }
            ContentValues done = new ContentValues();
            done.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(file, done, null, null);
        } catch (IOException | RuntimeException e) {
            // Ne pas laisser un fichier vide derrière soi.
            if (file != null) resolver.delete(file, null, null);
            return false;
        }
        saved.run();
        return true;
    }
}
