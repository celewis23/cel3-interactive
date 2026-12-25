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
            SharedPreferences prefs = c.getSharedPreferences("cel3-alerts", Context.MODE_PRIVATE);
            Set<String> seen = new HashSet<>(prefs.getStringSet("seen", Collections.emptySet()));
            Set<String> retained = new HashSet<>();
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i); String id = item.optString("key", item.optString("_id", item.optString("id")));
                if (id.isEmpty()) continue; retained.add(id);
                if (seen.contains(id) || item.optBoolean("isRead", false)) continue;
                String href = item.optString("href", item.optString("linkUrl", BuildConfig.START_PATH));
                Intent launch = new Intent(c, ConsoleActivity.class).putExtra("path", href);
                PendingIntent intent = PendingIntent.getActivity(c, id.hashCode(), launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                manager.notify(id, 0, new NotificationCompat.Builder(c, "cel3-messages").setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(item.optString("title", "CEL3 Interactive")).setContentText(item.optString("body"))
                    .setContentIntent(intent).setAutoCancel(true).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).build());
            }
            if (token.equals(DeviceSession.token(c))) prefs.edit().putStringSet("seen", retained).commit();
            return Result.success();
        } catch (Exception error) { return getRunAttemptCount() < 3 ? Result.retry() : Result.failure(); }
    }
}
