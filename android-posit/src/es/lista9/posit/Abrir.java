package es.lista9.posit;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Al tocar el pósit se abre la cesta. */
public class Abrir extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        ir(this, "/cesta");
        finish();
    }

    static void ir(Activity a, String pagina) {
        try {
            a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Datos.WEB + pagina)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException e) {
            android.widget.Toast.makeText(a, "No encuentro ningún navegador", android.widget.Toast.LENGTH_LONG).show();
        }
    }
}
