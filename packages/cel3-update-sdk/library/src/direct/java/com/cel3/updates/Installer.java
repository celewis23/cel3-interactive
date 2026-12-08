package com.cel3.updates;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.File;
public final class Installer {
 private Installer(){}
 public static boolean supportsDirectUpdates(){return true;}
 public static void install(Activity activity,File file){
  if(!activity.getPackageManager().canRequestPackageInstalls()){
   activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));
   return; // Host must offer Install again after returning; no silent permission/installation attempt.
  }
  Uri uri=FileProvider.getUriForFile(activity,activity.getPackageName()+".cel3.updates",file);
  activity.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
 }
}
