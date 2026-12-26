param([ValidateSet('console','portal')][string]$App = 'console', [string]$Version = '1.0.1', [int]$VersionCode = 2)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+$' -or $VersionCode -lt 1) { throw 'Invalid version' }
$owner = $App -eq 'console'
$name = if ($owner) { 'CEL3 Owner Console' } else { 'CEL3 Client Portal' }
$id = if ($owner) { 'com.cel3.console.windows' } else { 'com.cel3.portal.windows' }
$exe = if ($owner) { 'CEL3.OwnerConsole.exe' } else { 'CEL3.ClientPortal.exe' }
$upgrade = if ($owner) { '{C1294A36-FA93-4211-A518-539F5A094C17}' } else { '{72816373-DC23-4B6C-AB72-612033C6B637}' }
$component = if ($owner) { '{11F6F839-B55A-4FB6-B7E2-CF5F5550DB38}' } else { '{238DCE25-38A3-48CD-A788-47561AAB7221}' }
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "output/$App"))
$source = Join-Path $root $exe
if (!(Test-Path -LiteralPath $source)) { throw "Build $exe first" }
$info = [Diagnostics.FileVersionInfo]::GetVersionInfo($source)
if ($info.ProductName -ne $id -or $info.ProductVersion -ne $Version -or $info.FileVersion -ne "$Version.$VersionCode") { throw 'Executable identity/version mismatch' }
$work = Join-Path $root ('installer-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Copy-Item -LiteralPath $source -Destination (Join-Path $work 'AppExecutable')
$ddf = @"
.OPTION EXPLICIT
.Set CabinetNameTemplate=cab1.cab
.Set DiskDirectoryTemplate=$work
.Set CompressionType=LZX
.Set Cabinet=on
.Set Compress=on
.Set MaxDiskSize=0
.Set MaxCabinetSize=0
.Set RptFileName=$work\setup.rpt
.Set InfFileName=$work\setup.inf
"$work\AppExecutable" AppExecutable
"@
[IO.File]::WriteAllText((Join-Path $work 'payload.ddf'), $ddf)
& "$env:SystemRoot/System32/makecab.exe" /F (Join-Path $work 'payload.ddf') | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Cabinet generation failed' }
$msi = Join-Path $root "$id-$Version-windows-x64.msi"
if (Test-Path -LiteralPath $msi) { Remove-Item -LiteralPath $msi }
$installer = New-Object -ComObject WindowsInstaller.Installer
$db = $installer.OpenDatabase($msi, 3)
function Sql([string]$text) { $view=$db.OpenView($text); $view.Execute(); $view.Close() }
function Row([string]$table,[string[]]$columns,[object[]]$values) {
  $names = ($columns | ForEach-Object { '`' + $_ + '`' }) -join ','
  $marks = ($values | ForEach-Object { '?' }) -join ','
  $view = $db.OpenView("INSERT INTO ``$table`` ($names) VALUES ($marks)")
  $record = $installer.CreateRecord($values.Count)
  for ($i=0;$i -lt $values.Count;$i++) { if ($null -ne $values[$i]) { if ($values[$i] -is [int]) { $record.IntegerData($i+1)=$values[$i] } else { $record.StringData($i+1)=[string]$values[$i] } } }
  $view.Execute($record); $view.Close()
}
Sql 'CREATE TABLE `Property` (`Property` CHAR(72) NOT NULL, `Value` CHAR(0) LOCALIZABLE PRIMARY KEY `Property`)'
Sql 'CREATE TABLE `Directory` (`Directory` CHAR(72) NOT NULL, `Directory_Parent` CHAR(72), `DefaultDir` CHAR(255) NOT NULL LOCALIZABLE PRIMARY KEY `Directory`)'
Sql 'CREATE TABLE `Component` (`Component` CHAR(72) NOT NULL, `ComponentId` CHAR(38), `Directory_` CHAR(72) NOT NULL, `Attributes` SHORT NOT NULL, `Condition` CHAR(255), `KeyPath` CHAR(72) PRIMARY KEY `Component`)'
Sql 'CREATE TABLE `Feature` (`Feature` CHAR(38) NOT NULL, `Feature_Parent` CHAR(38), `Title` CHAR(64) LOCALIZABLE, `Description` CHAR(255) LOCALIZABLE, `Display` SHORT, `Level` SHORT NOT NULL, `Directory_` CHAR(72), `Attributes` SHORT NOT NULL PRIMARY KEY `Feature`)'
Sql 'CREATE TABLE `FeatureComponents` (`Feature_` CHAR(38) NOT NULL, `Component_` CHAR(72) NOT NULL PRIMARY KEY `Feature_`, `Component_`)'
Sql 'CREATE TABLE `File` (`File` CHAR(72) NOT NULL, `Component_` CHAR(72) NOT NULL, `FileName` CHAR(255) NOT NULL LOCALIZABLE, `FileSize` LONG NOT NULL, `Version` CHAR(72), `Language` CHAR(20), `Attributes` SHORT, `Sequence` SHORT NOT NULL PRIMARY KEY `File`)'
Sql 'CREATE TABLE `Media` (`DiskId` SHORT NOT NULL, `LastSequence` SHORT NOT NULL, `DiskPrompt` CHAR(64) LOCALIZABLE, `Cabinet` CHAR(255), `VolumeLabel` CHAR(32), `Source` CHAR(72) PRIMARY KEY `DiskId`)'
Sql 'CREATE TABLE `Registry` (`Registry` CHAR(72) NOT NULL, `Root` SHORT NOT NULL, `Key` CHAR(255) NOT NULL LOCALIZABLE, `Name` CHAR(255) LOCALIZABLE, `Value` CHAR(0) LOCALIZABLE, `Component_` CHAR(72) NOT NULL PRIMARY KEY `Registry`)'
Sql 'CREATE TABLE `Shortcut` (`Shortcut` CHAR(72) NOT NULL, `Directory_` CHAR(72) NOT NULL, `Name` CHAR(128) NOT NULL LOCALIZABLE, `Component_` CHAR(72) NOT NULL, `Target` CHAR(255) NOT NULL, `Arguments` CHAR(255), `Description` CHAR(255) LOCALIZABLE, `Hotkey` SHORT, `Icon_` CHAR(72), `IconIndex` SHORT, `ShowCmd` SHORT, `WkDir` CHAR(72) PRIMARY KEY `Shortcut`)'
Sql 'CREATE TABLE `Upgrade` (`UpgradeCode` CHAR(38) NOT NULL, `VersionMin` CHAR(20), `VersionMax` CHAR(20), `Language` CHAR(255), `Attributes` LONG NOT NULL, `Remove` CHAR(255), `ActionProperty` CHAR(72) NOT NULL PRIMARY KEY `UpgradeCode`, `VersionMin`, `VersionMax`, `Language`, `Attributes`)'
Sql 'CREATE TABLE `LaunchCondition` (`Condition` CHAR(255) NOT NULL, `Description` CHAR(255) NOT NULL LOCALIZABLE PRIMARY KEY `Condition`)'
Sql 'CREATE TABLE `CustomAction` (`Action` CHAR(72) NOT NULL, `Type` SHORT NOT NULL, `Source` CHAR(72), `Target` CHAR(255) PRIMARY KEY `Action`)'
Sql 'CREATE TABLE `InstallExecuteSequence` (`Action` CHAR(72) NOT NULL, `Condition` CHAR(255), `Sequence` SHORT PRIMARY KEY `Action`)'
Sql 'CREATE TABLE `AdminExecuteSequence` (`Action` CHAR(72) NOT NULL, `Condition` CHAR(255), `Sequence` SHORT PRIMARY KEY `Action`)'
$props = @{ ProductCode='{'+[guid]::NewGuid().ToString().ToUpper()+'}'; UpgradeCode=$upgrade; ProductName=$name; ProductVersion=$Version; ProductLanguage='1033'; Manufacturer='CEL3 Interactive'; ALLUSERS='2'; MSIINSTALLPERUSER='1'; ARPNOMODIFY='1'; ARPNOREPAIR='1'; ARPURLINFOABOUT='https://cel3interactive.com/apps'; INSTALLLEVEL='1'; LIMITUI='1'; MSIRESTARTMANAGERCONTROL='Disable'; SecureCustomProperties='OLDPRODUCTS;NEWPRODUCTS'; CEL3_APP_ID=$id; CEL3_VERSION_CODE="$VersionCode"; CEL3_MIN_WINDOWS_BUILD='19041'; CEL3_BUILD_CONFIGURATION='Release' }
foreach($entry in $props.GetEnumerator()) { Row 'Property' @('Property','Value') @($entry.Key,$entry.Value) }
foreach($d in @(@('TARGETDIR',$null,'SourceDir'),@('LocalAppDataFolder','TARGETDIR','.'),@('ProgramsDir','LocalAppDataFolder','Programs'),@('CEL3Dir','ProgramsDir','CEL3 Interactive'),@('INSTALLDIR','CEL3Dir',$name),@('ProgramMenuFolder','TARGETDIR','.'))) { Row 'Directory' @('Directory','Directory_Parent','DefaultDir') $d }
Row 'Component' @('Component','ComponentId','Directory_','Attributes','KeyPath') @('Application',$component,'INSTALLDIR',260,'InstallMarker')
Row 'Feature' @('Feature','Title','Display','Level','Directory_','Attributes') @('Main',$name,1,1,'INSTALLDIR',0)
Row 'FeatureComponents' @('Feature_','Component_') @('Main','Application')
Row 'File' @('File','Component_','FileName','FileSize','Version','Language','Attributes','Sequence') @('AppExecutable','Application',$exe,[int](Get-Item -LiteralPath $source).Length,"$Version.$VersionCode",'0',16896,1)
Row 'Registry' @('Registry','Root','Key','Name','Value','Component_') @('InstallMarker',1,"Software\CEL3Interactive\$id",'Installed','1','Application')
Row 'Media' @('DiskId','LastSequence','Cabinet') @(1,1,'#cab1')
Row 'Shortcut' @('Shortcut','Directory_','Name','Component_','Target','Description','ShowCmd','WkDir') @('StartMenu','ProgramMenuFolder',$name,'Application','[#AppExecutable]',$name,1,'INSTALLDIR')
Row 'Upgrade' @('UpgradeCode','VersionMax','Attributes','ActionProperty') @($upgrade,$Version,1,'OLDPRODUCTS')
Row 'Upgrade' @('UpgradeCode','VersionMin','Attributes','ActionProperty') @($upgrade,$Version,258,'NEWPRODUCTS')
Row 'LaunchCondition' @('Condition','Description') @('Installed OR NOT NEWPRODUCTS','A newer version of this app is already installed.')
Row 'LaunchCondition' @('Condition','Description') @('Installed OR VersionNT64','64-bit Windows is required. This app requires Windows 10 build 19041 or newer.')
Row 'CustomAction' @('Action','Type','Source','Target') @('CEL3Cleanup',18,'AppExecutable','--uninstall-cleanup')
$actions=@{FindRelatedProducts=25; LaunchConditions=100; CostInitialize=800; FileCost=900; CostFinalize=1000; MigrateFeatureStates=1200; InstallValidate=1400; InstallInitialize=1500; ProcessComponents=1600; UnpublishFeatures=1800; RemoveShortcuts=3200; RemoveFiles=3500; InstallFiles=4000; CreateShortcuts=4500; WriteRegistryValues=5000; RemoveRegistryValues=2600; RegisterUser=6000; RegisterProduct=6100; PublishFeatures=6300; PublishProduct=6400; InstallExecute=6500; RemoveExistingProducts=6600; InstallFinalize=6700 }
foreach($entry in $actions.GetEnumerator()) { Row 'InstallExecuteSequence' @('Action','Sequence') @($entry.Key,[int]$entry.Value) }
Row 'InstallExecuteSequence' @('Action','Condition','Sequence') @('CEL3Cleanup','REMOVE="ALL" AND NOT UPGRADINGPRODUCTCODE',3400)
$adminActions=@{CostInitialize=800;FileCost=900;CostFinalize=1000;InstallValidate=1400;InstallInitialize=1500;InstallAdminPackage=3900;InstallFiles=4000;InstallFinalize=6600}
foreach($entry in $adminActions.GetEnumerator()) { Row 'AdminExecuteSequence' @('Action','Sequence') @($entry.Key,[int]$entry.Value) }
$view=$db.OpenView('INSERT INTO `_Streams` (`Name`,`Data`) VALUES (?,?)'); $record=$installer.CreateRecord(2); $record.StringData(1)='cab1'; $record.SetStream(2,(Join-Path $work 'cab1.cab')); $view.Execute($record); $view.Close()
$summary=$db.SummaryInformation(20)
$summary.Property(2)=$name; $summary.Property(3)='CEL3 Interactive Windows application'; $summary.Property(4)='CEL3 Interactive'; $summary.Property(7)='x64;1033'; $summary.Property(9)='{'+[guid]::NewGuid().ToString().ToUpper()+'}'; $summary.Property(14)=500; $summary.Property(15)=2; $summary.Persist()
$db.Commit()
[Runtime.InteropServices.Marshal]::FinalReleaseComObject($db) | Out-Null
[Runtime.InteropServices.Marshal]::FinalReleaseComObject($installer) | Out-Null
Write-Output $msi
