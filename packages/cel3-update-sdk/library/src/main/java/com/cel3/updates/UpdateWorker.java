package com.cel3.updates;
import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.work.*;
import org.json.JSONObject;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/** Public-release background checks survive process death. Private checks require a host-provided worker/token integration. */
public final class UpdateWorker extends Worker {
 private Cel3Updater active;
 public UpdateWorker(@NonNull Context c,@NonNull WorkerParameters p){super(c,p);}
 public static void schedule(Context context,UpdateConfig config,long hours,boolean wifiOnlyDownload,boolean notifications)throws Exception{
  if(config.credential!=null)throw new IllegalArgumentException("Private background updates require a host Worker with a refreshed reader credential");
  JSONObject keys=new JSONObject(config.trustedManifestKeys);
  Data data=new Data.Builder().putString("origin",config.origin).putString("app",config.appId).putString("channel",config.channel).putString("keys",keys.toString()).putBoolean("download",wifiOnlyDownload).putBoolean("notify",notifications).build();
  Constraints constraints=new Constraints.Builder().setRequiredNetworkType(wifiOnlyDownload?NetworkType.UNMETERED:NetworkType.CONNECTED).build();
  PeriodicWorkRequest task=new PeriodicWorkRequest.Builder(UpdateWorker.class,Math.max(1,hours),TimeUnit.HOURS).setInputData(data).setConstraints(constraints).setBackoffCriteria(BackoffPolicy.EXPONENTIAL,30,TimeUnit.SECONDS).build();
  WorkManager.getInstance(context).enqueueUniquePeriodicWork("cel3-updates",ExistingPeriodicWorkPolicy.UPDATE,task);
 }
 public static void cancel(Context c){WorkManager.getInstance(c).cancelUniqueWork("cel3-updates");}
 @NonNull @Override public Result doWork(){
  try{
   if(isStopped())return Result.failure();
   JSONObject object=new JSONObject(getInputData().getString("keys"));Map<String,String> keys=new HashMap<>();var names=object.keys();while(names.hasNext()){String name=names.next();keys.put(name,object.getString(name));}
   UpdateConfig config=new UpdateConfig(getInputData().getString("origin"),getInputData().getString("app"),getInputData().getString("channel"),keys,null);
   active=new Cel3Updater(getApplicationContext(),config);UpdateRelease release=active.check();if(release==null)return Result.success();
   String label="Update available: "+release.versionName;
   if(getInputData().getBoolean("download",false)&&Installer.supportsDirectUpdates()){active.download(release,null);label="Update downloaded. Open the app to review and install.";}
   if(getInputData().getBoolean("notify",false))notifyUpdate(label);
   return Result.success();
  }catch(SecurityException e){return Result.failure();}catch(Exception e){return getRunAttemptCount()<3?Result.retry():Result.failure();}
 }
 @Override public void onStopped(){if(active!=null)active.cancelDownload();}
 private void notifyUpdate(String text){
  Context c=getApplicationContext();if(Build.VERSION.SDK_INT>=33&&ContextCompat.checkSelfPermission(c,Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
  NotificationManager manager=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);manager.createNotificationChannel(new NotificationChannel("cel3-updates","Application updates",NotificationManager.IMPORTANCE_DEFAULT));
  Intent launch=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());if(launch==null)return;
  PendingIntent intent=PendingIntent.getActivity(c,0,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  manager.notify(3103,new NotificationCompat.Builder(c,"cel3-updates").setSmallIcon(android.R.drawable.stat_sys_download_done).setContentTitle(c.getApplicationInfo().loadLabel(c.getPackageManager())).setContentText(text).setContentIntent(intent).setAutoCancel(true).build());
 }
}
