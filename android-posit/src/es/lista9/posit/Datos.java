package es.lista9.posit;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Lo que el pósit recuerda y cómo habla con La Lista. La clave solo sirve para ver la cesta y tachar. */
final class Datos {
    static final String WEB = "https://lista9.vercel.app";

    /** Una conversación con La Lista cada vez, para que lo tachado llegue en orden. */
    private static final Object TURNO = new Object();

    static SharedPreferences caja(Context c) {
        return c.getSharedPreferences("posit", Context.MODE_PRIVATE);
    }

    static String clave(Context c) {
        return caja(c).getString("clave", "");
    }

    /** La lista tal como se ve: lo último que llegó, con lo que se ha tachado aquí y aún no se ha mandado. */
    static JSONArray lista(Context c) {
        try {
            JSONArray lista = new JSONArray(caja(c).getString("lista", "[]"));
            JSONObject cambios = cambios(c);
            for (int i = 0; i < lista.length(); i++) {
                JSONObject x = lista.getJSONObject(i);
                String id = x.optString("id");
                if (cambios.has(id)) x.put("comprado", cambios.getBoolean(id));
            }
            return lista;
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static JSONObject cambios(Context c) {
        try {
            return new JSONObject(caja(c).getString("cambios", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** Tacha o destacha en el móvil. Se manda con el siguiente `pedir`, ahora o cuando haya cobertura. */
    static synchronized void tachar(Context c, String id) {
        try {
            JSONArray lista = lista(c);
            for (int i = 0; i < lista.length(); i++) {
                JSONObject x = lista.getJSONObject(i);
                if (!id.equals(x.optString("id"))) continue;
                caja(c).edit().putString("cambios", cambios(c).put(id, !x.optBoolean("comprado")).toString()).commit();
                return;
            }
        } catch (JSONException e) {
            // Una lista que no se entiende: llegará otra
        }
    }

    /** Olvida un cambio ya mandado, salvo que mientras tanto se haya vuelto a tocar. */
    private static synchronized void mandado(Context c, String id, boolean valor) throws JSONException {
        JSONObject cambios = cambios(c);
        if (cambios.has(id) && cambios.getBoolean(id) == valor) cambios.remove(id);
        // La lista guardada ya lo lleva puesto, para que no parpadee hasta que llegue la nueva
        JSONArray lista = new JSONArray(caja(c).getString("lista", "[]"));
        for (int i = 0; i < lista.length(); i++) {
            if (id.equals(lista.getJSONObject(i).optString("id"))) lista.getJSONObject(i).put("comprado", valor);
        }
        caja(c).edit().putString("cambios", cambios.toString()).putString("lista", lista.toString()).commit();
    }

    /** Manda lo tachado y pide la lista. Sin conexión se queda todo como está. No llamar desde el hilo principal. */
    static boolean pedir(Context c) {
        synchronized (TURNO) {
            if (clave(c).isEmpty()) return false;
            try {
                JSONObject cambios = cambios(c);
                List<String> ids = new ArrayList<>();
                for (Iterator<String> i = cambios.keys(); i.hasNext(); ) ids.add(i.next());
                for (String id : ids) {
                    boolean valor = cambios.getBoolean(id);
                    Respuesta r = llamar(c, new JSONObject().put("id", id).put("comprado", valor).toString());
                    if (r.estado == 401) return fuera(c);
                    // Si La Lista no lo entiende no lo va a entender luego: se olvida
                    if (r.estado != 200 && r.estado != 400) return false;
                    mandado(c, id, valor);
                }
                Respuesta r = llamar(c, null);
                if (r.estado == 401) return fuera(c);
                if (r.estado != 200) return false;
                JSONArray lista = new JSONObject(r.texto).getJSONArray("lista");
                caja(c).edit().putString("lista", lista.toString()).putLong("cuando", System.currentTimeMillis()).commit();
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }

    /** La clave ya no vale: hay que volver a enlazar. */
    private static boolean fuera(Context c) {
        caja(c).edit().remove("clave").remove("lista").remove("cambios").commit();
        return false;
    }

    private static final class Respuesta {
        int estado;
        String texto = "";
    }

    private static Respuesta llamar(Context c, String cuerpo) throws Exception {
        HttpURLConnection con = (HttpURLConnection) new URL(WEB + "/api/posit?v=2").openConnection();
        try {
            con.setConnectTimeout(6000);
            con.setReadTimeout(6000);
            con.setUseCaches(false);
            con.setRequestProperty("Authorization", "Bearer " + clave(c));
            if (cuerpo != null) {
                con.setRequestMethod("POST");
                con.setDoOutput(true);
                con.setRequestProperty("Content-Type", "application/json");
                con.getOutputStream().write(cuerpo.getBytes(StandardCharsets.UTF_8));
            }
            Respuesta r = new Respuesta();
            r.estado = con.getResponseCode();
            if (r.estado != 200) return r;
            ByteArrayOutputStream todo = new ByteArrayOutputStream();
            byte[] trozo = new byte[4096];
            try (InputStream entra = con.getInputStream()) {
                for (int n; (n = entra.read(trozo)) > 0; ) todo.write(trozo, 0, n);
            }
            r.texto = new String(todo.toByteArray(), StandardCharsets.UTF_8);
            return r;
        } finally {
            con.disconnect();
        }
    }

    private Datos() {}
}
