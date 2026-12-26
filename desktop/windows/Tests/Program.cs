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
var historyFile = Path.Combine(profile, "alerts-" + Guid.NewGuid() + ".json");
var history = new AlertHistory(historyFile, "test-device");
if (history.Observe([new("old",500,false)],1000).Count != 0) throw new Exception("Initial alert backlog was replayed");
if (!history.Observe([new("old",500,false),new("new",1100,false)],1200).SetEquals(["new"])) throw new Exception("New notification was not identified");
history = new AlertHistory(historyFile, "test-device"); history.Observe([],1300);
if (history.Observe([new("new",1100,false),new("late-old",800,false)],1400).Count != 0) throw new Exception("Restart or resurfacing replayed history");
if (!history.Observe([new("next",1500,false)],1600).SetEquals(["next"])) throw new Exception("Later new alert missing");
if (new AlertHistory(historyFile,"another-device").Observe([new("next",1500,false)],1700).Count != 0) throw new Exception("Another account received historical alerts");
if (File.ReadAllText(historyFile).Contains("test-device")) throw new Exception("Raw credential scope was stored");
var boundedFile = Path.Combine(profile, "bounded-alerts-" + Guid.NewGuid() + ".json");
var bounded = new AlertHistory(boundedFile,"test-device"); bounded.Observe([],1000);
bounded.Observe(Enumerable.Range(0,5000).Select(i=>new AlertItem("item"+i,2000+i,false)),8000);
if(new AlertHistory(boundedFile,"test-device").Observe([new("item0",2000,false)],9000).Count!=0)throw new Exception("Pruned history resurfaced as a new alert");
var updateHistory = Path.Combine(profile, "update-alerts-" + Guid.NewGuid() + ".json");
if (!new AlertHistory(updateHistory,AppIdentity.Id).AnnounceUpdate(AppIdentity.VersionCode+1) || new AlertHistory(updateHistory,AppIdentity.Id).AnnounceUpdate(AppIdentity.VersionCode+1)) throw new Exception("Update announcement was replayed");
DeviceVault.Save(token); var savedCredential = File.ReadAllBytes(Path.Combine(profile,"device.bin"));
var completedInstaller = new TaskCompletionSource<int>(); bool reopened = false;
var completing = UpdateRunner.Complete(() => Task.CompletedTask, () => completedInstaller.Task, code => { if(code!=0)throw new Exception("Wrong install result"); reopened=true; });
if (reopened) throw new Exception("App reopened before installer finished");
completedInstaller.SetResult(0); var completed=await completing;
if (!reopened || completed.Error is not null || completed.ExitCode!=0) throw new Exception("Successful update did not reopen the app");
foreach(var exit in new[]{3010,1602,1603}) {
 bool restarted=false;var result=await UpdateRunner.Complete(()=>Task.CompletedTask,()=>Task.FromResult(exit),code=>{if(code!=exit)throw new Exception("Wrong exit code");restarted=true;});
 if(!restarted || result.ExitCode!=exit)throw new Exception("Cancelled/failed/reboot-required update left the app closed");
}
bool installedBad=false,reopenedAfterRejected=false;
var rejectedUpdate=await UpdateRunner.Complete(()=>throw new InvalidDataException("test verification rejection"),()=>{installedBad=true;return Task.FromResult(0);},_=>reopenedAfterRejected=true);
if(installedBad || !reopenedAfterRejected || rejectedUpdate.Error is null)throw new Exception("Unverified update was installed or recovery did not reopen");
if(DeviceVault.Read()!=token || !savedCredential.SequenceEqual(File.ReadAllBytes(Path.Combine(profile,"device.bin"))))throw new Exception("Update workflow modified saved sign-in");
DeviceVault.Clear();
Console.WriteLine("PASS: alert baseline, restart/feed replay suppression, account separation, once-per-release update alerts, installer completion/reopen ordering, cancellation/failure recovery and unchanged encrypted sign-in.");
