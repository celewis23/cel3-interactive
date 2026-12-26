package com.cel3.meterwise;

import android.content.*;
import android.security.keystore.*;
import android.util.Base64;
import android.webkit.CookieManager;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Native-only refresh credential. No password or Javascript bridge is persisted. */
final class DeviceSession {
    private static long generation;
    private static android.content.SharedPreferences prefs(Context c) { return c.getSharedPreferences("cel3-device-session", Context.MODE_PRIVATE); }
    private static javax.crypto.SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore"); store.load(null);
        String alias = "cel3-device-session-v1";
        if (store.containsAlias(alias)) return (javax.crypto.SecretKey) store.getKey(alias, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }
    static synchronized String token(Context c) {
        try {
            String encrypted = prefs(c).getString("token", null); if (encrypted == null) return null;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(prefs(c).getString("iv", ""), Base64.NO_WRAP)));
            return new String(cipher.doFinal(Base64.decode(encrypted, Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception error) { prefs(c).edit().clear().commit(); return null; }
    }
    private static synchronized void save(Context c, String token, long expectedGeneration) throws Exception {
        if (generation != expectedGeneration) { request("/api/mobile/device", "DELETE", token, null, null); return; }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding"); cipher.init(Cipher.ENCRYPT_MODE, key());
        if (!prefs(c).edit().putString("token", Base64.encodeToString(cipher.doFinal(token.getBytes(StandardCharsets.UTF_8)), Base64.NO_WRAP))
            .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP)).commit()) throw new IOException("Could not save device sign-in");
    }
    static void clear(Context c) {
        String old;
        synchronized (DeviceSession.class) { old = token(c); generation++; prefs(c).edit().clear().commit(); }
        NativeNotifications.cancel(c);
        if (old != null) new Thread(() -> { try { request("/api/mobile/device", "DELETE", old, null, null); } catch (Exception ignored) {} }).start();
    }
    static final class Response {
        final int status; final String body, cookie;
        Response(int status, String body, String cookie) { this.status = status; this.body = body; this.cookie = cookie; }
    }
    static Response request(String path, String method, String token, String cookie, String body) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(BuildConfig.BACKOFFICE_URL + path).openConnection();
        connection.setRequestMethod(method); connection.setInstanceFollowRedirects(false); connection.setUseCaches(false);
        connection.setConnectTimeout(15000); connection.setReadTimeout(30000);
        if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
        if (cookie != null) connection.setRequestProperty("Cookie", cookie);
        connection.setRequestProperty("Origin", BuildConfig.BACKOFFICE_URL);
        try {
            if (body != null) {
                connection.setDoOutput(true); connection.setRequestProperty("Content-Type", "application/json");
                try (OutputStream output = connection.getOutputStream()) { output.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int status = connection.getResponseCode();
            InputStream input = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            if (input != null) try (input) {
                byte[] buffer = new byte[4096]; int count;
                while ((count = input.read(buffer)) != -1) { if (output.size() + count > 1048576) throw new IOException("Response too large"); output.write(buffer, 0, count); }
            }
            return new Response(status, output.toString("UTF-8"), connection.getHeaderField("Set-Cookie"));
        } finally { connection.disconnect(); }
    }
    /** Must run off the UI thread. A temporary outage never deletes a sign-in. */
    static String restore(Context c) throws Exception {
        String token = token(c); if (token == null) return null;
        Response response = request("/api/mobile/device", "GET", token, null, null);
        synchronized (DeviceSession.class) {
            if (!token.equals(token(c))) return null;
            if (response.status == 401 || response.status == 403) { generation++; prefs(c).edit().clear().commit(); return null; }
            if (response.status != 200) throw new IOException("Device session unavailable");
            return response.cookie;
        }
    }
    static void enroll(Context c, String cookie) throws Exception {
        long current; synchronized (DeviceSession.class) { if (token(c) != null) return; current = generation; }
        Response response = request("/api/mobile/device", "POST", null, cookie, "{\"kind\":\"" + BuildConfig.APP_KIND + "\"}");
        if (response.status != 200) return;
        String token = new JSONObject(response.body).getString("token");
        if (!token.matches("[a-f0-9]{64}")) throw new IOException("Invalid device credential");
        save(c, token, current);
        NativeNotifications.begin(c, token);
    }
}
