package es.lista9.posit;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup.LayoutParams;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** La única pantalla: enlazar el móvil y poner el pósit. */
public class Principal extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        recoger(getIntent());
        dibujar();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        recoger(i);
        dibujar();
    }

    @Override
    protected void onResume() {
        super.onResume();
        dibujar();
    }

    /** La web devuelve aquí la clave: lista9posit://enlazar?clave=... */
    private void recoger(Intent i) {
        Uri u = i == null ? null : i.getData();
        String clave = u != null && "lista9posit".equals(u.getScheme()) ? u.getQueryParameter("clave") : null;
        if (clave == null || !clave.matches("[0-9a-f]{64}")) return;
        i.setData(null);
        Datos.caja(this).edit().putString("clave", clave).remove("lista").remove("cambios").remove("cuando").apply();
        actualizar();
    }

    private void actualizar() {
        new Thread(() -> {
            Datos.pedir(this);
            Posit.pintar(this);
            runOnUiThread(this::dibujar);
        }).start();
    }

    private void dibujar() {
        boolean enlazado = !Datos.clave(this).isEmpty();
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        ComponentName posit = new ComponentName(this, Posit.class);
        boolean puesto = m.getAppWidgetIds(posit).length > 0;

        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.VERTICAL);
        caja.setGravity(Gravity.CENTER_HORIZONTAL);
        caja.setPadding(dp(24), dp(24), dp(24), dp(24));
        caja.setFitsSystemWindows(true);

        ImageView rex = new ImageView(this);
        rex.setImageResource(R.drawable.rex);
        caja.addView(rex, new LinearLayout.LayoutParams(dp(200), dp(220)));
        texto(caja, "Pósit de Rex", 30, true);
        texto(caja, !enlazado ? "Primero enlázame con vuestra lista. Se abrirá la web: toca «Enlazar este móvil»."
            : puesto ? "Hecho. En el pósit, toca un producto para tacharlo, el título para abrir la cesta y la flecha para ponerlo al día."
            : "Enlazado. Ahora pega el pósit en tu pantalla.", 17, false);

        if (!enlazado) boton(caja, "Enlazar con La Lista", () -> Abrir.ir(this, "/posit"));
        else {
            if (!puesto) boton(caja, "Pegar el pósit", () -> {
                if (m.isRequestPinAppWidgetSupported()) m.requestPinAppWidget(posit, null, null);
                else android.widget.Toast.makeText(this, "Mantén pulsada la pantalla de inicio, toca Widgets y busca Pósit de Rex", android.widget.Toast.LENGTH_LONG).show();
            });
            boton(caja, "Abrir la cesta", () -> Abrir.ir(this, "/cesta"));
        }
        ScrollView todo = new ScrollView(this);
        todo.setBackgroundColor(getColor(R.color.rex));
        todo.addView(caja);
        setContentView(todo);
    }

    private void texto(LinearLayout caja, String t, int tam, boolean negrita) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.WHITE);
        v.setTextSize(tam);
        v.setGravity(Gravity.CENTER);
        if (negrita) v.setTypeface(v.getTypeface(), android.graphics.Typeface.BOLD);
        v.setPadding(0, dp(10), 0, 0);
        caja.addView(v);
    }

    private void boton(LinearLayout caja, String t, Runnable hacer) {
        Button v = new Button(this);
        v.setText(t);
        v.setAllCaps(false);
        v.setTextSize(19);
        v.setTextColor(getColor(R.color.tinta));
        v.setTypeface(v.getTypeface(), android.graphics.Typeface.BOLD);
        v.setBackgroundResource(R.drawable.boton);
        v.setStateListAnimator(null);
        v.setOnClickListener(x -> hacer.run());
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, dp(58));
        p.topMargin = dp(18);
        caja.addView(v, p);
    }

    private int dp(int n) {
        return Math.round(n * getResources().getDisplayMetrics().density);
    }
}
