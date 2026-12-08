package com.cel3.updates;
import android.app.Activity;
import java.io.File;
/** Play artifact has no install-packages permission or FileProvider and refuses APK downloads. */
public final class Installer {
 private Installer(){}
 public static boolean supportsDirectUpdates(){return false;}
 public static void install(Activity activity,File file){throw new UnsupportedOperationException("Use Google Play-supported update mechanisms");}
}
