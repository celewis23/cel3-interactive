using System.Security.Cryptography;
using System.Text.Json;
using Org.BouncyCastle.Crypto.Parameters;
using Org.BouncyCastle.Crypto.Signers;
using Org.BouncyCastle.Security;
using Org.BouncyCastle.X509;
using Cel3.Desktop;

var profile = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "test-profile"));
AppIdentity.DataDirectory = profile;
var token = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
DeviceVault.Save(token);
if (DeviceVault.Read() != token || System.Text.Encoding.UTF8.GetString(File.ReadAllBytes(Path.Combine(profile,"device.bin"))).Contains(token)) throw new Exception("DPAPI persistence failed");
DeviceVault.Clear(); if(DeviceVault.Read() is not null) throw new Exception("Sign-out failed");
if(!AppIdentity.TrustedPath("/admin") || !AppIdentity.TrustedPath("/admin/messages") || AppIdentity.TrustedPath("/administrator") || AppIdentity.Trusted(new Uri("https://cel3interactive.com.evil.example/admin"))) throw new Exception("Origin/path isolation failed");
var key = new Ed25519PrivateKeyParameters(new SecureRandom());
var publicKey = Convert.ToBase64String(SubjectPublicKeyInfoFactory.CreateSubjectPublicKeyInfo(key.GeneratePublicKey()).GetEncoded());
var id=Guid.NewGuid().ToString();
object Manifest(string scope="cel3-console-windows",int? code=null,DateTime? expires=null) => new {
 schemaVersion=2,appId=scope,platform="windows",issuedAt=DateTime.UtcNow,expiresAt=expires??DateTime.UtcNow.AddMinutes(5),
 release=new {id,versionCode=code??AppIdentity.VersionCode+1,versionName="1.1.0",packageName=AppIdentity.Id,channel="stable",minimumWindowsBuild=19041,architectures=new[]{"x64"},releaseNotes=new[]{"Test fixture"},artifact=new{downloadUrl=AppIdentity.Origin+"/api/v1/releases/"+id+"/download",sha256=new string('a',64),sizeBytes=10,installerFormat="msi",authenticodeStatus="unsigned"}}
};
JsonElement Envelope(object payload,bool tamper=false){var bytes=JsonSerializer.SerializeToUtf8Bytes(payload);var signer=new Ed25519Signer();signer.Init(true,key);signer.BlockUpdate(bytes,0,bytes.Length);var signature=signer.GenerateSignature();if(tamper) signature[0]^=1;return JsonSerializer.SerializeToElement(new{keyId="test-key",payload=Convert.ToBase64String(bytes),signature=Convert.ToBase64String(signature)});}
var release=WindowsUpdates.Verify(Envelope(Manifest()),publicKey,"test-key");
foreach(var invalid in new[]{Envelope(Manifest(),true),Envelope(Manifest("other")),Envelope(Manifest(code:AppIdentity.VersionCode)),Envelope(Manifest(expires:DateTime.UtcNow.AddMinutes(-1)))}){
 bool rejected=false;try{WindowsUpdates.Verify(invalid,publicKey,"test-key");}catch(InvalidDataException){rejected=true;}if(!rejected)throw new Exception("Invalid update accepted");
}
var file=Path.Combine(profile,"invalid.msi");File.WriteAllBytes(file,new byte[10]);
try{await WindowsUpdates.VerifyFile(file,release);throw new Exception("Tampered installer accepted");}catch(InvalidDataException){}
Console.WriteLine("PASS: DPAPI persistence/sign-out, origin isolation, Ed25519 verification, wrong app/version/expiry rejection, installer checksum rejection.");
