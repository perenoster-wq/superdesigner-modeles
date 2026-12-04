package ci.frereamourdemarie.pensees;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;

public class MainActivity extends Activity {
    private static final int CHOIX_PHOTO = 41;
    private WebView vue;
    private ValueCallback<Uri[]> rappelPhoto;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        vue = new WebView(this);
        vue.setBackgroundColor(0xFF0D0B1E);
        setContentView(vue);

        final WebViewAssetLoader chargeur = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings r = vue.getSettings();
        r.setJavaScriptEnabled(true);
        r.setDomStorageEnabled(true);
        r.setDatabaseEnabled(true);
        r.setAllowFileAccess(false);
        r.setMediaPlaybackRequiresUserGesture(false);
        r.setTextZoom(100);

        vue.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                return chargeur.shouldInterceptRequest(req.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                return !"appassets.androidplatform.net".equals(req.getUrl().getHost());
            }
        });
        vue.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> rappel, FileChooserParams p) {
                if (rappelPhoto != null) rappelPhoto.onReceiveValue(null);
                rappelPhoto = rappel;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("image/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "Choisir une photo"), CHOIX_PHOTO);
                } catch (Exception e) {
                    rappelPhoto = null;
                    return false;
                }
                return true;
            }
        });
        vue.addJavascriptInterface(new Pont(), "AndroidPQ");
        if (etat != null) vue.restoreState(etat);
        else vue.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle sortie) {
        super.onSaveInstanceState(sortie);
        vue.saveState(sortie);
    }

    @Override
    protected void onActivityResult(int code, int resultat, Intent donnees) {
        if (code == CHOIX_PHOTO && rappelPhoto != null) {
            Uri[] res = null;
            if (resultat == RESULT_OK && donnees != null && donnees.getData() != null) res = new Uri[]{donnees.getData()};
            rappelPhoto.onReceiveValue(res);
            rappelPhoto = null;
            return;
        }
        super.onActivityResult(code, resultat, donnees);
    }

    @Override
    public void onBackPressed() {
        vue.evaluateJavascript("(window.retourAndroid && window.retourAndroid()) ? 'oui' : 'non'", valeur -> {
            if (valeur == null || !valeur.contains("oui")) MainActivity.super.onBackPressed();
        });
    }

    private class Pont {
        @JavascriptInterface
        public void partager(final String base64, final String texte, final String nom) {
            runOnUiThread(() -> {
                try {
                    File dossier = new File(getCacheDir(), "partage");
                    if (!dossier.exists()) dossier.mkdirs();
                    File[] anciens = dossier.listFiles();
                    if (anciens != null) for (File f : anciens) f.delete();
                    String n = (nom == null || nom.isEmpty()) ? "pensee.png" : nom.replaceAll("[^A-Za-z0-9._-]", "_");
                    File fichier = new File(dossier, n);
                    FileOutputStream sortie = new FileOutputStream(fichier);
                    sortie.write(Base64.decode(base64, Base64.DEFAULT));
                    sortie.close();
                    Uri uri = FileProvider.getUriForFile(MainActivity.this, "ci.frereamourdemarie.pensees.fichiers", fichier);
                    Intent envoi = new Intent(Intent.ACTION_SEND);
                    envoi.setType("image/png");
                    envoi.putExtra(Intent.EXTRA_STREAM, uri);
                    if (texte != null && !texte.isEmpty()) envoi.putExtra(Intent.EXTRA_TEXT, texte);
                    envoi.setClipData(ClipData.newRawUri("", uri));
                    envoi.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(envoi, "Partager la pensée"));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Partage impossible : " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
