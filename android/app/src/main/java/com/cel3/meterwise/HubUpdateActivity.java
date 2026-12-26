package com.cel3.meterwise;

import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import com.cel3.updates.*;
import java.io.File;

/** Only the official pinned-manifest SDK can authorize an installation. */
public class HubUpdateActivity extends Activity {
    private Cel3Updater updater;
    private UpdateRelease release;
    private File ready;
    private TextView status;
    private Button action, cancel;
    private volatile boolean closed;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state); updater = new Cel3Updater(this, HubUpdates.config(this));
        LinearLayout panel = new LinearLayout(this); panel.setOrientation(LinearLayout.VERTICAL); panel.setPadding(36, 56, 36, 36); panel.setBackgroundColor(0xFF10172C);
        TextView title = new TextView(this); title.setText("Software updates"); title.setTextColor(0xFF8DE6D8); title.setTextSize(26); panel.addView(title);
        status = new TextView(this); status.setTextColor(0xFFE1ECF8); status.setPadding(0, 24, 0, 24); panel.addView(status);
        action = new Button(this); action.setOnClickListener(v -> { if (ready != null) install(); else if (release != null) download(); else check(); }); panel.addView(action);
        cancel = new Button(this); cancel.setText("Cancel download"); cancel.setEnabled(false); cancel.setOnClickListener(v -> updater.cancelDownload()); panel.addView(cancel);
        Button close = new Button(this); close.setText("Not now"); close.setOnClickListener(v -> finish()); panel.addView(close);
        CheckBox alerts = new CheckBox(this); alerts.setText("Notify me about software updates"); alerts.setTextColor(0xFFE1ECF8);
        android.content.SharedPreferences preferences = getSharedPreferences("cel3-update-prompts", MODE_PRIVATE);
        alerts.setChecked(preferences.getBoolean("notifications", true));
        alerts.setOnCheckedChangeListener((button, checked) -> {
            preferences.edit().putBoolean("notifications", checked).apply();
            HubUpdateWorker.schedule(this);
        }); panel.addView(alerts);
        setContentView(panel); check();
    }
    private void ui(Runnable task) { runOnUiThread(() -> { if (!closed) task.run(); }); }
    private void check() {
        release = null; ready = null; status.setText("Checking for updates…"); action.setEnabled(false);
        new Thread(() -> {
            try {
                UpdateRelease found = updater.check();
                ui(() -> { release = found; if (found != null) HubUpdates.claimAnnouncement(this, found.versionCode); status.setText(found == null ? "No newer compatible release is available." : found.versionName + "\n\n" + found.notes + "\n\nSave your work before installing."); action.setText(found == null ? "Check again" : "Download update"); action.setEnabled(true); });
            } catch (Exception error) { failed("Unable to check for updates. Check your connection and try again."); }
        }).start();
    }
    private void download() {
        action.setEnabled(false); cancel.setEnabled(true); status.setText("Downloading verified update…");
        new Thread(() -> {
            try {
                File file = updater.download(release, (done, total) -> ui(() -> status.setText("Downloading: " + (100 * done / total) + "%")));
                ui(() -> { ready = file; cancel.setEnabled(false); status.setText("Package verified. Tap Install update to review Android’s installer."); action.setText("Install update"); action.setEnabled(true); });
            } catch (Exception error) { failed("Download cancelled or failed verification. Retry when you are ready."); }
        }).start();
    }
    private void install() {
        // Refresh authorization and verify the immutable artifact again before every installer launch.
        action.setEnabled(false);
        new Thread(() -> {
            try {
                UpdateRelease current = updater.check();
                if (current == null || !current.id.equals(release.id)) { ui(this::check); return; }
                updater.verifyPackage(ready, current);
                ui(() -> {
                    try { updater.install(this, ready, current); status.setText("Complete Android’s prompt. If you enabled installation permission, return here and tap Install update again."); }
                    catch (Exception error) { status.setText("Unable to open the installer. Check installation permissions and try again."); }
                    action.setEnabled(true);
                });
            } catch (Exception error) { failed("Unable to authorize this installation. Check again before installing."); }
        }).start();
    }
    private void failed(String message) { ui(() -> { status.setText(message); action.setText(ready == null ? (release == null ? "Check again" : "Retry download") : "Install update"); action.setEnabled(true); cancel.setEnabled(false); }); }
    @Override protected void onDestroy() { closed = true; updater.cancelDownload(); super.onDestroy(); }
}
