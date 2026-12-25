package com.cel3.meterwise;

import android.app.NotificationManager;
import android.content.*;

public class UpdateLaterReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent intent) {
        c.getSystemService(NotificationManager.class).cancel(3103);
    }
}
