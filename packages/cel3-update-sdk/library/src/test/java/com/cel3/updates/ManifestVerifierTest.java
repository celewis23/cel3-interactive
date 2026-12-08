package com.cel3.updates;
import org.junit.Test;
import java.util.Base64;
import java.security.*;
import static org.junit.Assert.*;
public class ManifestVerifierTest {
 @Test public void verifiesPinnedKeyAndRejectsTampering()throws Exception{
  KeyPair key=KeyPairGenerator.getInstance("Ed25519").generateKeyPair();byte[] bytes="{\"versionCode\":2}".getBytes(java.nio.charset.StandardCharsets.UTF_8);
  Signature signer=Signature.getInstance("Ed25519");signer.initSign(key.getPrivate());signer.update(bytes);String sig=Base64.getEncoder().encodeToString(signer.sign());String pub=Base64.getEncoder().encodeToString(key.getPublic().getEncoded());
  assertArrayEquals(bytes,ManifestVerifier.verify(Base64.getEncoder().encodeToString(bytes),sig,pub));
  try{ManifestVerifier.verify(Base64.getEncoder().encodeToString("tampered".getBytes()),sig,pub);fail("Tampered manifest accepted");}catch(SecurityException expected){}
 }
}
