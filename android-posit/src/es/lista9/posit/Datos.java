package es.lista9.posit;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** Lo que el pósit recuerda y cómo pregunta a La Lista. La clave solo sirve para leer la cesta. */
final class Datos {
    static final String WEB = "https://lista9.vercel.app";

    static SharedPreferences caja(Context c) {
        return c.getSharedPreferences("posit", Context.MODE_PRIVATE);
    }

    static String clave(Context c) {
        return caja(c).getString("clave", "");
    }

    static JSONArray lista(Context c) {
        try {
            return new JSONArray(caja(c).getString("lista", "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    /** Pide la lista. Sin conexión se queda la última que hubiera. No llamar desde el hilo principal. */
    static boolean pedir(Context c) {
        String clave = clave(c);
        if (clave.isEmpty()) return false;
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(WEB + "/api/posit").openConnection();
            con.setConnectTimeout(6000);
            con.setReadTimeout(6000);
            con.setUseCaches(false);
            con.setRequestProperty("Authorization", "Bearer " + clave);
            int estado = con.getResponseCode();
            if (estado == 401) {
                caja(c).edit().remove("clave").remove("lista").apply();
                return false;
            }
            if (estado != 200) return false;
            ByteArrayOutputStream todo = new ByteArrayOutputStream();
            byte[] trozo = new byte[4096];
            try (InputStream entra = con.getInputStream()) {
                for (int n; (n = entra.read(trozo)) > 0; ) todo.write(trozo, 0, n);
            }
            JSONArray lista = new JSONObject(new String(todo.toByteArray(), StandardCharsets.UTF_8)).getJSONArray("lista");
            caja(c).edit().putString("lista", lista.toString()).putLong("cuando", System.currentTimeMillis()).apply();
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private Datos() {}
}
