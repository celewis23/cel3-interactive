package com.cel3.updates;
import org.json.JSONObject;
import java.io.File;
public final class UpdateRelease {
 public final String id,versionName,packageName,downloadUrl,sha256,certificateSha256,notes;
 public final long versionCode,sizeBytes;
 public final int minimumSdk;
 public final boolean required;
 final String signedPayload,signature,keyId;
 UpdateRelease(JSONObject release,String payload,String signature,String keyId)throws Exception{
  id=release.getString("id");versionName=release.getString("versionName");versionCode=release.getLong("versionCode");packageName=release.getString("packageName");minimumSdk=release.getInt("minimumSdkVersion");required=release.getBoolean("required");
  JSONObject artifact=release.getJSONObject("artifact");downloadUrl=artifact.getString("downloadUrl");sha256=artifact.getString("sha256");certificateSha256=artifact.getString("signingCertificateSha256");sizeBytes=artifact.getLong("sizeBytes");
  notes=release.getJSONArray("releaseNotes").join("\n").replace("\"","");signedPayload=payload;this.signature=signature;this.keyId=keyId;
  if(!sha256.matches("[a-f0-9]{64}")||!certificateSha256.matches("[a-f0-9]{64}")||sizeBytes<1||sizeBytes>536870912)throw new SecurityException("Invalid artifact metadata");
 }
}
