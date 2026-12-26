package com.cel3.meterwise;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.*;
import org.json.*;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.time.Instant;

/** Best-effort background delivery; Android may defer work during Doze. */
public class NativeNotifications extends Worker {
    public NativeNotifications(Context c, WorkerParameters p) { super(c, p); }
    static void schedule(Context c) {
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("cel3-client-alerts", ExistingPeriodicWorkPolicy.KEEP,
            new PeriodicWorkRequest.Builder(NativeNotifications.class, 15, TimeUnit.MINUTES).setConstraints(constraints).build());
    }
    static void refresh(Context c) {
        WorkManager.getInstance(c).enqueueUniqueWork("cel3-client-alerts-now", ExistingWorkPolicy.KEEP,
            new OneTimeWorkRequest.Builder(NativeNotifications.class).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build());
    }
    static synchronized void begin(Context c, String token) throws Exception {
        if (!token.equals(DeviceSession.token(c))) return;
        if (!c.getSharedPreferences("cel3-alerts", Context.MODE_PRIVATE).edit().putInt("historyVersion", 2).putString("scope", scope(token)).putLong("baseline", System.currentTimeMillis()).putString("history", "{}").commit()) throw new java.io.IOException("Unable to save alert baseline");
    }
    static void cancel(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork("cel3-client-alerts"); WorkManager.getInstance(c).cancelUniqueWork("cel3-client-alerts-now");
        c.getSharedPreferences("cel3-alerts", Context.MODE_PRIVATE).edit().clear().commit();
        NotificationManager manager = c.getSystemService(NotificationManager.class); if (manager != null) manager.cancelAll();
    }
    @Override public Result doWork() {
        Context c = getApplicationContext(); String token = DeviceSession.token(c); if (token == null) return Result.success();
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return Result.success();
        NotificationManager manager = c.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel("cel3-messages", "Messages and client requests", NotificationManager.IMPORTANCE_HIGH));
        if (!manager.areNotificationsEnabled() || manager.getNotificationChannel("cel3-messages").getImportance() == NotificationManager.IMPORTANCE_NONE) return Result.success();
        try {
            DeviceSession.Response response = DeviceSession.request("/api/mobile/notifications", "GET", token, null, null);
            if (!token.equals(DeviceSession.token(c))) return Result.success();
            if (response.status == 401 || response.status == 403) { DeviceSession.clear(c); return Result.success(); }
            if (response.status != 200) return Result.retry();
            JSONArray items = new JSONObject(response.body).getJSONArray("notifications");
            synchronized (NativeNotifications.class) {
            if (!token.equals(DeviceSession.token(c))) return Result.success();
            SharedPreferences prefs = c.getSharedPreferences("cel3-alerts", Context.MODE_PRIVATE);
            String scope = scope(token);
            boolean initialized = prefs.getInt("historyVersion", 0) == 2 && scope.equals(prefs.getString("scope", ""));
            Map<String, Long> seen = new HashMap<>();
            if (initialized) {
                JSONObject stored = new JSONObject(prefs.getString("history", "{}"));
                for (Iterator<String> keys = stored.keys(); keys.hasNext();) { String key = keys.next(); seen.put(key, stored.optLong(key)); }
            }
            NotificationHistory history = new NotificationHistory(initialized, prefs.getLong("baseline", 0), seen);
            List<NotificationHistory.Item> batch = new ArrayList<>();
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i); long timestamp = 0;
                try { timestamp = Instant.parse(item.optString("timestamp", item.optString("createdAt"))).toEpochMilli(); } catch (Exception ignored) { }
                batch.add(new NotificationHistory.Item(item.optString("key", item.optString("_id", item.optString("id"))), timestamp, item.optBoolean("isRead", false)));
            }
            Set<String> fresh = history.observe(batch, System.currentTimeMillis());
            JSONObject stored = new JSONObject(history.seen);
            if (!prefs.edit().putInt("historyVersion", 2).putString("scope", scope).putBoolean("initialized", true).putLong("baseline", history.baseline).putString("history", stored.toString()).remove("seen").commit()) return Result.retry();
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i); String id = item.optString("key", item.optString("_id", item.optString("id")));
                if (!fresh.contains(id) || !token.equals(DeviceSession.token(c))) continue;
                String href = item.optString("href", item.optString("linkUrl", BuildConfig.START_PATH));
                Intent launch = new Intent(c, ConsoleActivity.class).putExtra("path", href);
                PendingIntent intent = PendingIntent.getActivity(c, id.hashCode(), launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                manager.notify(id, 0, new NotificationCompat.Builder(c, "cel3-messages").setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(item.optString("title", "CEL3 Interactive")).setContentText(item.optString("body"))
                    .setContentIntent(intent).setAutoCancel(true).setOnlyAlertOnce(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).build());
            }
            }
            return Result.success();
        } catch (Exception error) { return getRunAttemptCount() < 3 ? Result.retry() : Result.failure(); }
    }
    private static String scope(String token) throws Exception {
        byte[] hash = java.security.MessageDigest.getInstance("SHA-256").digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        StringBuilder result = new StringBuilder(); for (byte b : hash) result.append(String.format(java.util.Locale.ROOT, "%02x", b & 255)); return result.toString();
    }
}
