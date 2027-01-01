package es.lista9.posit;

import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.text.format.DateFormat;
import android.text.format.DateUtils;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Date;
import org.json.JSONArray;

/** El pósit de la pantalla de inicio. */
public class Posit extends AppWidgetProvider {
    private static final String REFRESCAR = "es.lista9.posit.REFRESCAR";
    private static final String TACHAR = "es.lista9.posit.TACHAR";

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        programar(c);
        pintar(c);
        alDia(c);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        if (REFRESCAR.equals(i.getAction())) alDia(c);
        else if (TACHAR.equals(i.getAction()) && i.getStringExtra("id") != null) {
            // Primero se ve tachado y luego se manda
            Datos.tachar(c, i.getStringExtra("id"));
            pintar(c);
            alDia(c);
        }
        else super.onReceive(c, i);
    }

    @Override
    public void onDisabled(Context c) {
        c.getSystemService(JobScheduler.class).cancel(1);
    }

    private void alDia(Context c) {
        final PendingResult vuelta = goAsync();
        new Thread(() -> {
            try {
                Datos.pedir(c);
                pintar(c);
            } finally {
                if (vuelta != null) vuelta.finish();
            }
        }).start();
    }

    /** Android no deja mirar más a menudo que cada 15 minutos. */
    static void programar(Context c) {
        JobScheduler agenda = c.getSystemService(JobScheduler.class);
        if (agenda.getPendingJob(1) != null) return;
        agenda.schedule(new JobInfo.Builder(1, new ComponentName(c, Refresco.class))
            .setPeriodic(15 * 60 * 1000L)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .build());
    }

    static void pintar(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, Posit.class));
        boolean enlazado = !Datos.clave(c).isEmpty();
        JSONArray lista = Datos.lista(c);
        int cosas = lista.length();
        int faltan = 0;
        for (int i = 0; i < cosas; i++) if (!lista.optJSONObject(i).optBoolean("comprado")) faltan++;
        long cuando = Datos.caja(c).getLong("cuando", 0);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.posit);
            v.setTextViewText(R.id.titulo, cosas == 0 ? "La compra" : faltan == 0 ? "¡Todo!" : "Compra (" + faltan + ")");

            Intent filas = new Intent(c, Filas.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
            filas.setData(Uri.parse(filas.toUri(Intent.URI_INTENT_SCHEME)));
            v.setRemoteAdapter(R.id.lista, filas);
            v.setViewVisibility(R.id.lista, cosas > 0 ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.vacio, cosas > 0 ? View.GONE : View.VISIBLE);
            v.setTextViewText(R.id.vacio, !enlazado ? "Tócame para enlazarme con La Lista." : cuando == 0 ? "Preguntando a Rex..." : "No falta nada. Rex no se fía.");
            v.setTextViewText(R.id.pie, cuando == 0 || !enlazado ? "" : "Visto " + (DateUtils.isToday(cuando) ? "a las " : "el " + DateFormat.format("d/M", cuando) + " a las ") + DateFormat.getTimeFormat(c).format(new Date(cuando)));

            Intent destino = new Intent(c, enlazado ? Abrir.class : Principal.class);
            v.setOnClickPendingIntent(R.id.papel, PendingIntent.getActivity(c, enlazado ? 1 : 2, destino, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            int mutable = android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            v.setPendingIntentTemplate(R.id.lista, PendingIntent.getBroadcast(c, 3, new Intent(c, Posit.class).setAction(TACHAR), mutable | PendingIntent.FLAG_UPDATE_CURRENT));
            v.setOnClickPendingIntent(R.id.refrescar, PendingIntent.getBroadcast(c, 4, new Intent(c, Posit.class).setAction(REFRESCAR), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            m.updateAppWidget(id, v);
        }
        m.notifyAppWidgetViewDataChanged(ids, R.id.lista);
    }
}
