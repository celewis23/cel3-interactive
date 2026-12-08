package com.cel3.updates;
import java.util.Arrays;
import java.util.Base64;
import org.bouncycastle.crypto.params.Ed25519PublicKeyParameters;
import org.bouncycastle.crypto.signers.Ed25519Signer;

public final class ManifestVerifier {
 private static final byte[] PREFIX={0x30,0x2a,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x03,0x21,0x00};
 private ManifestVerifier(){}
 public static byte[] verify(String payload,String signature,String pinnedKey) throws Exception {
  byte[] der=Base64.getDecoder().decode(pinnedKey),bytes=Base64.getDecoder().decode(payload),sig=Base64.getDecoder().decode(signature);
  if(der.length!=44||!Arrays.equals(Arrays.copyOf(der,12),PREFIX)||bytes.length>65536||sig.length!=64)throw new SecurityException("Invalid signed manifest encoding");
  Ed25519Signer verifier=new Ed25519Signer();verifier.init(false,new Ed25519PublicKeyParameters(der,12));verifier.update(bytes,0,bytes.length);
  if(!verifier.verifySignature(sig))throw new SecurityException("Manifest signature rejected");return bytes;
 }
}
