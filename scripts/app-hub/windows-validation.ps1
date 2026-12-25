param([Parameter(Mandatory)][string]$InstallerPath,[Parameter(Mandatory)][string]$WorkDirectory)
$ErrorActionPreference='Stop'
$path=[IO.Path]::GetFullPath($InstallerPath)
$work=[IO.Path]::GetFullPath($WorkDirectory)
if (!(Test-Path -LiteralPath $path -PathType Leaf) -or !(Test-Path -LiteralPath $work -PathType Container)) { throw 'Missing validation input' }
$installer=New-Object -ComObject WindowsInstaller.Installer
$db=$installer.OpenDatabase($path,0)
function Rows([string]$query,[int]$count) {
  $view=$db.OpenView($query); [void]$view.Execute()
  while ($null -ne ($record=$view.Fetch())) { $row=@(); for($i=1;$i -le $count;$i++){ $row+= $record.StringData($i) }; Write-Output -NoEnumerate $row }
  [void]$view.Close()
}
$props=@{}; foreach($row in (Rows 'SELECT `Property`,`Value` FROM `Property`' 2)){ $props[$row[0]]=$row[1] }
$id=$props.CEL3_APP_ID
if ($id -notin @('com.cel3.console.windows','com.cel3.portal.windows')) { throw 'Unrecognized Windows app' }
$owner=$id -eq 'com.cel3.console.windows'
$expectedExe=if($owner){'CEL3.OwnerConsole.exe'}else{'CEL3.ClientPortal.exe'}
$expectedName=if($owner){'CEL3 Owner Console'}else{'CEL3 Client Portal'}
$expectedUpgrade=if($owner){'{C1294A36-FA93-4211-A518-539F5A094C17}'}else{'{72816373-DC23-4B6C-AB72-612033C6B637}'}
if ($props.UpgradeCode -ne $expectedUpgrade -or $props.CEL3_BUILD_CONFIGURATION -ne 'Release' -or $props.ProductVersion -notmatch '^\d+\.\d+\.\d+$' -or $props.CEL3_VERSION_CODE -notmatch '^\d+$' -or $props.CEL3_MIN_WINDOWS_BUILD -ne '19041') { throw 'Invalid release identity' }
if($db.SummaryInformation(0).Property(7) -ne 'x64;1033') { throw 'MSI must target x64' }
if($props.ALLUSERS -ne '2' -or $props.MSIINSTALLPERUSER -ne '1' -or $props.ProductName -ne $expectedName){throw 'Expected a per-user installer'}
$dirs=@{}; foreach($row in (Rows 'SELECT `Directory`,`Directory_Parent`,`DefaultDir` FROM `Directory`' 3)){$dirs[$row[0]]=($row[1..2] -join '|')}
$expectedDirs=@{TARGETDIR='|SourceDir';LocalAppDataFolder='TARGETDIR|.';ProgramsDir='LocalAppDataFolder|Programs';CEL3Dir='ProgramsDir|CEL3 Interactive';INSTALLDIR="CEL3Dir|$expectedName";ProgramMenuFolder='TARGETDIR|.'}
if($dirs.Count -ne $expectedDirs.Count){throw 'Unexpected installer directories'}
foreach($entry in $expectedDirs.GetEnumerator()){if($dirs[$entry.Key] -ne $entry.Value){throw 'Unexpected installation target'}}
$shortcuts=@(Rows 'SELECT `Directory_`,`Name`,`Target`,`Arguments` FROM `Shortcut`' 4)
if($shortcuts.Count -ne 1 -or ($shortcuts[0] -join '|') -ne "ProgramMenuFolder|$expectedName|[#AppExecutable]|"){throw 'Unexpected installer shortcut'}
$files=@(Rows 'SELECT `File`,`FileName`,`FileSize`,`Version` FROM `File`' 4)
if($files.Count -ne 1 -or $files[0][0] -ne 'AppExecutable' -or $files[0][1] -ne $expectedExe -or $files[0][3] -ne ($props.ProductVersion+'.'+$props.CEL3_VERSION_CODE)) { throw 'Unexpected installer payload' }
$custom=@(Rows 'SELECT `Action`,`Type`,`Source`,`Target` FROM `CustomAction`' 4)
if($custom.Count -ne 1 -or ($custom[0] -join '|') -ne 'CEL3Cleanup|18|AppExecutable|--uninstall-cleanup') { throw 'Unexpected executable installer action' }
$allowed=@('FindRelatedProducts','LaunchConditions','CostInitialize','FileCost','CostFinalize','MigrateFeatureStates','InstallValidate','InstallInitialize','ProcessComponents','UnpublishFeatures','RemoveShortcuts','RemoveFiles','InstallFiles','CreateShortcuts','WriteRegistryValues','RemoveRegistryValues','RegisterUser','RegisterProduct','PublishFeatures','PublishProduct','InstallExecute','RemoveExistingProducts','InstallFinalize','CEL3Cleanup')
foreach($row in (Rows 'SELECT `Action`,`Condition` FROM `InstallExecuteSequence`' 2)) {
  if($row[0] -notin $allowed) { throw 'Unexpected installer sequence action' }
  if($row[0] -eq 'CEL3Cleanup' -and $row[1] -ne 'REMOVE="ALL" AND NOT UPGRADINGPRODUCTCODE') { throw 'Uninstall cleanup must preserve upgrades' }
}
foreach($row in (Rows 'SELECT `Action` FROM `AdminExecuteSequence`' 1)){if($row[0] -notin @('CostInitialize','FileCost','CostFinalize','InstallValidate','InstallInitialize','InstallAdminPackage','InstallFiles','InstallFinalize')){throw 'Unexpected administrative installer action'}}
$tables=@(Rows 'SELECT `Name` FROM `_Tables`' 1 | ForEach-Object { $_[0] })
foreach($t in @('Binary','MsiEmbeddedUI','InstallUISequence','ServiceInstall','ServiceControl','Environment','IniFile','RemoveIniFile','MoveFiles','DuplicateFile','RemoveFile')) { if($tables -contains $t){throw 'Unsupported installer table'} }
$registry=@(Rows 'SELECT `Root`,`Key`,`Name`,`Value` FROM `Registry`' 4)
if($registry.Count -ne 1 -or ($registry[0] -join '|') -ne "1|Software\CEL3Interactive\$id|Installed|1") { throw 'Unexpected registry writes' }
$media=@(Rows 'SELECT `Cabinet`,`LastSequence` FROM `Media`' 2)
if($media.Count -ne 1 -or ($media[0] -join '|') -ne '#cab1|1'){throw 'Unexpected installer cabinet'}
Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices;
public static class Cel3MsiStream {
 [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern uint MsiOpenDatabase(string p,IntPtr mode,out uint db);
 [DllImport("msi.dll",CharSet=CharSet.Unicode)] static extern uint MsiDatabaseOpenView(uint db,string sql,out uint view);
 [DllImport("msi.dll")] static extern uint MsiViewExecute(uint view,uint record);
 [DllImport("msi.dll")] static extern uint MsiViewFetch(uint view,out uint record);
 [DllImport("msi.dll")] static extern uint MsiRecordReadStream(uint record,uint field,byte[] data,ref uint size);
 [DllImport("msi.dll")] static extern uint MsiCloseHandle(uint handle);
 static void Check(uint code){if(code!=0)throw new InvalidDataException("MSI stream error "+code);}
 public static void Extract(string path,string dest){uint db=0,view=0,record=0;try{
 Check(MsiOpenDatabase(path,IntPtr.Zero,out db));Check(MsiDatabaseOpenView(db,"SELECT `Data` FROM `_Streams` WHERE `Name`='cab1'",out view));Check(MsiViewExecute(view,0));Check(MsiViewFetch(view,out record));
 using(var output=File.Create(dest)){byte[] bytes=new byte[65536];uint size;long total=0;do{size=(uint)bytes.Length;Check(MsiRecordReadStream(record,1,bytes,ref size));total+=size;if(total>536870912)throw new InvalidDataException("Cabinet too large");output.Write(bytes,0,(int)size);}while(size>0);}
 }finally{if(record!=0)MsiCloseHandle(record);if(view!=0)MsiCloseHandle(view);if(db!=0)MsiCloseHandle(db);}}
}
'@
$cab=Join-Path $work 'payload.cab'; [Cel3MsiStream]::Extract($path,$cab)
& "$env:SystemRoot/System32/expand.exe" '-R' '-F:AppExecutable' $cab $work | Out-Null
if($LASTEXITCODE -ne 0){throw 'Cabinet extraction failed'}
$payload=Join-Path $work 'AppExecutable'; $file=Get-Item -LiteralPath $payload
if($file.Length -ne [long]$files[0][2]){throw 'Incomplete cabinet payload'}
$info=[Diagnostics.FileVersionInfo]::GetVersionInfo($payload)
if($info.ProductName -ne $id -or $info.ProductVersion -ne $props.ProductVersion -or $info.FileVersion -ne $files[0][3]){throw 'Executable identity/version mismatch'}
$stream=[IO.File]::OpenRead($payload);$reader=[IO.BinaryReader]::new($stream)
try{$stream.Position=0x3c;$offset=$reader.ReadInt32();$stream.Position=$offset;if($reader.ReadUInt32() -ne 0x4550 -or $reader.ReadUInt16() -ne 0x8664){throw 'Executable must be x64 PE'}}finally{$reader.Dispose()}
$signature=Get-AuthenticodeSignature -LiteralPath $path
$status=switch($signature.Status.ToString()){'NotSigned'{'unsigned'} 'Valid'{'valid'} default{throw 'Invalid Windows publisher signature'}}
$cert=if($status -eq 'valid'){[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($signature.SignerCertificate.RawData)).ToLowerInvariant()}else{$null}
@{platform='windows';installerFormat='msi';publisherProtection='hub_manifest';payloadVerified=$true;buildConfiguration='Release';packageName=$id;versionName=$props.ProductVersion;versionCode=[int]$props.CEL3_VERSION_CODE;minimumWindowsBuild=19041;architectures=@('x64');upgradeCode=$props.UpgradeCode;authenticodeStatus=$status;signatureVerified=($status -eq 'valid');signingCertificateSha256=$cert;sizeBytes=(Get-Item -LiteralPath $path).Length;sha256=(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant();payloadSha256=(Get-FileHash -LiteralPath $payload -Algorithm SHA256).Hash.ToLowerInvariant()} | ConvertTo-Json -Compress
