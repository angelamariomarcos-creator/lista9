package es.lista9.posit;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** Las líneas del pósit, una por producto. */
public class Filas extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent i) {
        final Context c = getApplicationContext();
        return new RemoteViewsFactory() {
            private JSONArray lista = new JSONArray();

            @Override public void onCreate() {}
            @Override public void onDestroy() {}
            @Override public void onDataSetChanged() { lista = Datos.lista(c); }
            @Override public int getCount() { return lista.length(); }
            @Override public RemoteViews getLoadingView() { return null; }
            @Override public int getViewTypeCount() { return 1; }
            @Override public long getItemId(int p) { return p; }
            @Override public boolean hasStableIds() { return false; }

            @Override
            public RemoteViews getViewAt(int p) {
                RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.fila);
                JSONObject x = lista.optJSONObject(p);
                if (x != null) {
                    int n = x.optInt("cantidad", 1);
                    v.setTextViewText(R.id.fila, x.optString("emoji", "") + " " + x.optString("nombre", "") + (n > 1 ? "  ×" + n : ""));
                }
                v.setOnClickFillInIntent(R.id.fila, new Intent());
                return v;
            }
        };
    }
}
