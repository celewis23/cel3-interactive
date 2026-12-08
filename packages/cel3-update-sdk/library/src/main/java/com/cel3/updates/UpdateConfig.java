package com.cel3.updates;

import java.net.URI;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Keys are pinned publisher Ed25519 public keys (base64 X.509), never fetched from an update response. */
public final class UpdateConfig {
 public interface ReaderCredential { String getToken() throws Exception; }
 public final String origin, appId, channel;
 public final Map<String,String> trustedManifestKeys;
 public final ReaderCredential credential;
 public UpdateConfig(String origin,String appId,String channel,Map<String,String> keys,ReaderCredential credential){
  URI uri=URI.create(origin);
  if(!"https".equals(uri.getScheme())||uri.getHost()==null||uri.getUserInfo()!=null||uri.getQuery()!=null||uri.getFragment()!=null||!(uri.getPath().isEmpty()||uri.getPath().equals("/")))throw new IllegalArgumentException("Use an HTTPS API origin");
  if(!appId.matches("[a-z0-9-]{1,80}")||!channel.matches("internal|alpha|beta|stable|enterprise")||keys.isEmpty())throw new IllegalArgumentException("Invalid App Hub configuration");
  this.origin=origin.replaceAll("/$","");this.appId=appId;this.channel=channel;this.trustedManifestKeys=Collections.unmodifiableMap(new HashMap<>(keys));this.credential=credential;
 }
}
