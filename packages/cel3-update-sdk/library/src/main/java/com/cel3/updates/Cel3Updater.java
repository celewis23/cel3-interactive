package com.cel3.updates;

import android.app.Activity;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import org.json.JSONObject;
import org.json.JSONArray;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;

/** All network and verification methods must be called off the main thread. No application data is sent. */
public final class Cel3Updater {
 public interface Progress { void changed(long downloaded,long total); }
 private final Context context;private final UpdateConfig config;private final AtomicBoolean cancelled=new AtomicBoolean();
 public Cel3Updater(Context context,UpdateConfig config){this.context=context.getApplicationContext();this.config=config;}
 public void cancelDownload(){cancelled.set(true);}
 private PackageInfo installed()throws Exception{return context.getPackageManager().getPackageInfo(context.getPackageName(),Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES);}
 private long code(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
 private HttpURLConnection connect(String url)throws Exception{
  URL target=new URL(url);URI base=URI.create(config.origin);
  int port=target.getPort()==-1?443:target.getPort();int basePort=base.getPort()==-1?443:base.getPort();
  if(!"https".equals(target.getProtocol())||!base.getHost().equals(target.getHost())||port!=basePort||target.getUserInfo()!=null)throw new SecurityException("Cross-origin download refused");
  HttpURLConnection c=(HttpURLConnection)target.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(30000);
  if(config.credential!=null){String token=config.credential.getToken();if(token!=null&&!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);}
  return c;
 }
 public UpdateRelease check()throws Exception{
  String abi=Build.SUPPORTED_ABIS[0];String path=config.origin+"/api/v1/apps/"+config.appId+"/updates?platform=android&versionCode="+code(installed())+"&channel="+config.channel+"&sdkVersion="+Build.VERSION.SDK_INT+"&architecture="+URLEncoder.encode(abi,"UTF-8");
  HttpURLConnection c=connect(path);
  try{if(c.getResponseCode()!=200)throw new IOException("Update check failed: "+c.getResponseCode());JSONObject response=new JSONObject(new String(readBounded(c.getInputStream(),131072),StandardCharsets.UTF_8));
   if(!response.getBoolean("updateAvailable"))return null;
   JSONObject signed=response.getJSONObject("signedManifest");String id=signed.getString("keyId"),key=config.trustedManifestKeys.get(id);if(key==null)throw new SecurityException("Unknown manifest signing key");
   String payload=signed.getString("payload"),signature=signed.getString("signature");JSONObject verified=new JSONObject(new String(ManifestVerifier.verify(payload,signature,key),StandardCharsets.UTF_8));
   if(verified.getInt("schemaVersion")!=1||!config.appId.equals(verified.getString("appId"))||!"android".equals(verified.getString("platform")))throw new SecurityException("Manifest scope mismatch");
   Instant now=Instant.now(),issued=Instant.parse(verified.getString("issuedAt")),expiry=Instant.parse(verified.getString("expiresAt"));
   if(!expiry.isAfter(now)||issued.isAfter(now.plusSeconds(120))||expiry.isAfter(issued.plusSeconds(900)))throw new SecurityException("Expired or invalid manifest time");
   JSONObject release=verified.getJSONObject("release");if(!config.channel.equals(release.getString("channel")))throw new SecurityException("Channel mismatch");
   JSONArray abis=release.getJSONArray("architectures");boolean matches=abis.length()==0;for(int i=0;i<abis.length();i++)if(abi.equals(abis.getString(i)))matches=true;
   UpdateRelease r=new UpdateRelease(release,payload,signature,id);
   if(!matches||r.minimumSdk>Build.VERSION.SDK_INT||r.versionCode<=code(installed())||!r.packageName.equals(context.getPackageName()))throw new SecurityException("Incompatible release");
   return r;
  }finally{c.disconnect();}
 }
 public File download(UpdateRelease release,Progress progress)throws Exception{
  if(!Installer.supportsDirectUpdates())throw new UnsupportedOperationException("Use Google Play update APIs in Play builds");
  cancelled.set(false);File dir=new File(context.getCacheDir(),"cel3-updates");if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException("Cannot create update cache");
  File file=new File(dir,"update-"+release.versionCode+".apk");HttpURLConnection c=connect(release.downloadUrl);
  try{if(c.getResponseCode()!=200)throw new IOException("Download failed: "+c.getResponseCode());long size=0;
   try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(file)){byte[] buffer=new byte[65536];int n;while((n=in.read(buffer))!=-1){if(cancelled.get()||Thread.currentThread().isInterrupted())throw new InterruptedIOException("Download cancelled");size+=n;if(size>release.sizeBytes)throw new SecurityException("Package exceeds signed size");out.write(buffer,0,n);if(progress!=null)progress.changed(size,release.sizeBytes);}}
   verifyPackage(file,release);return file;
  }catch(Exception e){file.delete();throw e;}finally{c.disconnect();}
 }
 public void verifyPackage(File file,UpdateRelease release)throws Exception{
  if(file.length()!=release.sizeBytes)throw new SecurityException("Package size mismatch");
  MessageDigest digest=MessageDigest.getInstance("SHA-256");try(InputStream in=new FileInputStream(file)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)digest.update(b,0,n);}
  if(!hex(digest.digest()).equals(release.sha256))throw new SecurityException("Package checksum mismatch");
  PackageManager pm=context.getPackageManager();int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
  PackageInfo apk=pm.getPackageArchiveInfo(file.getAbsolutePath(),flags);if(apk==null||!context.getPackageName().equals(apk.packageName)||!release.packageName.equals(apk.packageName)||code(apk)!=release.versionCode||!release.versionName.equals(apk.versionName)||code(apk)<=code(installed()))throw new SecurityException("APK identity/version mismatch");
  if(apk.applicationInfo==null||(apk.applicationInfo.flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0||apk.applicationInfo.minSdkVersion>Build.VERSION.SDK_INT)throw new SecurityException("APK compatibility rejected");
  Signature[] signatures=Build.VERSION.SDK_INT>=28&&apk.signingInfo!=null?apk.signingInfo.getApkContentsSigners():apk.signatures;
  if(signatures==null||signatures.length!=1||!hex(MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray())).equals(release.certificateSha256))throw new SecurityException("APK signer mismatch");
  PackageInfo current=installed();Signature[] trusted=Build.VERSION.SDK_INT>=28&&current.signingInfo!=null?current.signingInfo.getApkContentsSigners():current.signatures;
  // v1 supports exact signing continuity. Signing-key lineage rotation needs a separately tested migration.
  if(trusted==null||trusted.length!=1||!trusted[0].equals(signatures[0]))throw new SecurityException("Update signing identity differs from installed application");
 }
 public void install(Activity activity,File file,UpdateRelease release)throws Exception{
  verifyPackage(file,release);Installer.install(activity,file);
 }
 /** Returns true once after a higher installed version launches; stores only local version state. */
 public boolean recordLaunch()throws Exception{long current=code(installed());var prefs=context.getSharedPreferences("cel3-updates",Context.MODE_PRIVATE);long previous=prefs.getLong("installed-version",current);prefs.edit().putLong("installed-version",current).apply();return current>previous;}
 public static String hex(byte[] bytes){StringBuilder b=new StringBuilder();for(byte v:bytes)b.append(String.format("%02x",v&255));return b.toString();}
 private static byte[] readBounded(InputStream in,int limit)throws IOException{try(in;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>limit)throw new IOException("Response too large");out.write(b,0,n);}return out.toByteArray();}}
}
