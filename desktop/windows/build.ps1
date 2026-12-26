param([string]$Version='1.0.2',[int]$VersionCode=3,[string]$OfflineFeed)
$ErrorActionPreference='Stop'
foreach($app in @('console','portal')) {
  $project=if($app -eq 'console'){'Console/Cel3.OwnerConsole.csproj'}else{'Portal/Cel3.ClientPortal.csproj'}
  $arguments=@('publish',(Join-Path $PSScriptRoot $project),'-c','Release','-r','win-x64','--self-contained','true','-p:PublishSingleFile=true','-p:IncludeNativeLibrariesForSelfExtract=true','-p:EnableCompressionInSingleFile=true',"-p:Version=$Version","-p:DesktopVersionCode=$VersionCode",'-o',(Join-Path $PSScriptRoot "output/$app"))
  if($OfflineFeed){$arguments+=@('--source',[IO.Path]::GetFullPath($OfflineFeed),'-p:NuGetAudit=false')}
  & dotnet @arguments
  if($LASTEXITCODE -ne 0){throw "Build failed: $app"}
  & (Join-Path $PSScriptRoot 'build-installer.ps1') -App $app -Version $Version -VersionCode $VersionCode
}
