package com.cel3.updates.sample;
import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.widget.*;
import com.cel3.updates.*;
import java.io.File;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Explicit test application. Enter the real test registration and pinned public key; no invented release data. */
public final class MainActivity extends Activity {
 private final ExecutorService executor=Executors.newSingleThreadExecutor();
 private Cel3Updater updater;private TextView status;private EditText origin,app,keyId,key,channel,reader,localData;private File downloaded;
 @Override public void onCreate(Bundle b){super.onCreate(b);
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);layout.setPadding(32,64,32,32);ScrollView scroll=new ScrollView(this);scroll.addView(layout);setContentView(scroll);
  TextView title=new TextView(this);title.setText("CEL3 Update SDK · Test application");title.setTextSize(24);layout.addView(title);
  status=new TextView(this);status.setText("Configure a real sample application registration to test updates.");layout.addView(status);
  origin=field(layout,"HTTPS App Hub origin","https://cel3interactive.com");app=field(layout,"Registered sample app slug","");keyId=field(layout,"Pinned manifest key ID","");key=field(layout,"Pinned X.509 Ed25519 public key (base64)","");
  channel=field(layout,"Release channel (internal, alpha, beta, stable, enterprise)","stable");
  reader=field(layout,"Temporary reader token (optional; not saved)","");reader.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);reader.setSaveEnabled(false);reader.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
  localData=field(layout,"Local data preservation test",getPreferences(0).getString("test-data",""));
  button(layout,"Save local test data",()->{getPreferences(0).edit().putString("test-data",localData.getText().toString()).apply();status.setText("Local test data saved. Verify it remains after an update.");});
  button(layout,"Check for updates",this::check);
  button(layout,"Cancel download",()->{if(updater!=null)updater.cancelDownload();});
  button(layout,"Schedule public Wi-Fi update checks",()->{try{UpdateWorker.schedule(this,config(),12,true,true);status.setText("Public update checks scheduled. Grant notification permission in Settings if desired.");}catch(Exception e){status.setText(e.getMessage());}});
 }
 private UpdateConfig config(){String token=reader.getText().toString().trim();return new UpdateConfig(origin.getText().toString().trim(),app.getText().toString().trim(),channel.getText().toString().trim(),Collections.singletonMap(keyId.getText().toString().trim(),key.getText().toString().trim()),token.isEmpty()?null:()->token);}
 private void check(){
  try{updater=new Cel3Updater(this,config());boolean changed=updater.recordLaunch();status.setText(changed?"Updated version detected. Your local test data is still available.":"Checking…");}catch(Exception e){status.setText(e.getMessage());return;}
  executor.execute(()->{try{UpdateRelease r=updater.check();runOnUiThread(()->{if(r==null){status.setText("No compatible newer release.");return;}
   new AlertDialog.Builder(this).setTitle("Update "+r.versionName).setMessage("Available version: "+r.versionName+"\nDownload: "+r.sizeBytes+" bytes\n\n"+r.notes).setNegativeButton("Remind me later",(d,w)->status.setText("You can check again when ready.")).setPositiveButton("Download and install",(d,w)->download(r)).show();
  });}catch(Exception e){runOnUiThread(()->status.setText(e.getMessage()));}});
 }
 private void download(UpdateRelease r){executor.execute(()->{try{downloaded=updater.download(r,(n,total)->runOnUiThread(()->status.setText("Downloading: "+n+" / "+total+" bytes")));runOnUiThread(()->new AlertDialog.Builder(this).setTitle("Package verified").setMessage("Android will ask you to confirm installation. If installation permission is required, grant it and tap Install again.").setPositiveButton("Install",(d,w)->install(r)).setNeutralButton("Later",null).show());}catch(Exception e){runOnUiThread(()->status.setText("Download failed: "+e.getMessage()+". Check again to retry."));}});}
 private void install(UpdateRelease r){try{updater.install(this,downloaded,r);new AlertDialog.Builder(this).setMessage("After returning from installation settings, retry if necessary.").setPositiveButton("Install again",(d,w)->install(r)).setNegativeButton("Close",null).show();}catch(Exception e){status.setText(e.getMessage());}}
 private EditText field(LinearLayout layout,String hint,String value){EditText field=new EditText(this);field.setHint(hint);field.setText(value);field.setSingleLine();layout.addView(field);return field;}
 private void button(LinearLayout layout,String text,Runnable action){Button button=new Button(this);button.setText(text);button.setOnClickListener(v->action.run());layout.addView(button);}
 @Override protected void onDestroy(){if(updater!=null)updater.cancelDownload();executor.shutdownNow();super.onDestroy();}
}
