package com.cel3.meterwise;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.*;
import com.cel3.updates.*;
import java.util.concurrent.TimeUnit;

/** Public signed discovery only; no automatic package downloads or installation. */
public class HubUpdateWorker extends Worker {
    public HubUpdateWorker(Context c, WorkerParameters p) { super(c, p); }
    static void schedule(Context c) {
        // Retire the generic worker if an earlier development build scheduled it.
        UpdateWorker.cancel(c);
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("cel3-app-updates", ExistingPeriodicWorkPolicy.KEEP,
            new PeriodicWorkRequest.Builder(HubUpdateWorker.class, 12, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build());
    }
    @Override public Result doWork() {
        Context c = getApplicationContext();
        SharedPreferences prefs = c.getSharedPreferences("cel3-update-prompts", Context.MODE_PRIVATE);
        if (!prefs.getBoolean("notifications", true)) return Result.success();
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return Result.success();
        try {
            UpdateRelease release = new Cel3Updater(c, HubUpdates.config(c)).check();
            if (release == null || release.versionCode <= prefs.getLong("notifiedCode", 0)) return Result.success();
            NotificationManager manager = c.getSystemService(NotificationManager.class);
            manager.createNotificationChannel(new NotificationChannel("cel3-updates", "Application updates", NotificationManager.IMPORTANCE_DEFAULT));
            if (!manager.areNotificationsEnabled() || manager.getNotificationChannel("cel3-updates").getImportance() == NotificationManager.IMPORTANCE_NONE) return Result.success();
            if (!HubUpdates.claimAnnouncement(c, release.versionCode)) return Result.success();
            PendingIntent update = PendingIntent.getActivity(c, 3103, new Intent(c, UpdateActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            PendingIntent later = PendingIntent.getBroadcast(c, 3104, new Intent(c, UpdateLaterReceiver.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            manager.notify(3103, new NotificationCompat.Builder(c, "cel3-updates").setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("Update available: " + release.versionName).setContentText("Review release notes and choose when to install.")
                .setContentIntent(update).setAutoCancel(true).setOnlyAlertOnce(true).addAction(0, "Update now", update).addAction(0, "Not now", later).build());
            return Result.success();
        } catch (SecurityException error) { return Result.failure(); }
        catch (Exception error) { return getRunAttemptCount() < 3 ? Result.retry() : Result.failure(); }
    }
}
