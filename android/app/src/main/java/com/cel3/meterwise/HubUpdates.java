package com.cel3.meterwise;

import android.app.*;
import android.content.*;
import com.cel3.updates.*;
import java.util.Map;

final class HubUpdates {
    static UpdateConfig config(Context context) {
        return new UpdateConfig("https://cel3interactive.com", BuildConfig.HUB_SLUG, "stable",
            Map.of("cel3-production-2026-12", "MCowBQYDK2VwAyEAWYpuiV1J78J8vtXt49NWjodQm5VBQdfQx+Qv8ndw3Ms="), "owner".equals(BuildConfig.APP_KIND) ? () -> {
                String token = DeviceSession.token(context);
                return token == null ? null : "device_" + token;
            } : null);
    }
    static void start(Activity activity) {
        Context c = activity.getApplicationContext();
        SharedPreferences prefs = c.getSharedPreferences("cel3-update-prompts", Context.MODE_PRIVATE);
        HubUpdateWorker.schedule(c);
        if (System.currentTimeMillis() - prefs.getLong("checkedAt", 0) < 6 * 60 * 60_000L) return;
        new Thread(() -> {
            try {
                Cel3Updater updater = new Cel3Updater(c, config(c)); updater.recordLaunch();
                UpdateRelease release = updater.check();
                prefs.edit().putLong("checkedAt", System.currentTimeMillis()).apply();
                if (release == null) return;
                activity.runOnUiThread(() -> {
                    if (activity.isFinishing() || activity.isDestroyed()) return;
                    new AlertDialog.Builder(activity).setTitle("Update available: " + release.versionName)
                        .setMessage(release.notes + "\n\nSave your work before updating. Installation needs your confirmation.")
                        .setPositiveButton("Update now", (dialog, which) -> activity.startActivity(new Intent(activity, UpdateActivity.class)))
                        .setNegativeButton("Not now", null).show();
                });
            } catch (Exception ignored) { /* Offline checks never interrupt application use. */ }
        }).start();
    }
}
