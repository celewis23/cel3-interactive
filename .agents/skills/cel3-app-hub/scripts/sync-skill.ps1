param([string]$DestinationRoot)
$ErrorActionPreference='Stop'
$source=Split-Path $PSScriptRoot -Parent
if(!$DestinationRoot){$DestinationRoot=if($env:CODEX_HOME){Join-Path $env:CODEX_HOME 'skills'}else{Join-Path ([Environment]::GetFolderPath('UserProfile')) '.codex/skills'}}
$destination=Join-Path ([IO.Path]::GetFullPath($DestinationRoot)) 'cel3-app-hub'
if([IO.Path]::GetFullPath($source) -eq [IO.Path]::GetFullPath($destination)){Write-Output 'Source already is destination';return}
if(Test-Path (Join-Path $destination 'SKILL.md')){if((Get-Content (Join-Path $destination 'SKILL.md') -Raw) -notmatch '(?m)^name: cel3-app-hub\s*$'){throw 'Destination belongs to another skill'}}
New-Item -ItemType Directory -Force $destination | Out-Null
Get-ChildItem -LiteralPath $source -Force|ForEach-Object{Copy-Item -LiteralPath $_.FullName -Destination $destination -Recurse -Force}
& (Join-Path $destination 'scripts/validate-package.ps1')
Write-Output "Installed cel3-app-hub at $destination"
