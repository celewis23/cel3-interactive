$ErrorActionPreference='Stop'
$skill=Split-Path $PSScriptRoot -Parent
$body=Get-Content (Join-Path $skill 'SKILL.md') -Raw
if($body -notmatch '(?m)^name: cel3-app-hub\s*$'){throw 'Invalid skill identity'}
foreach($link in [regex]::Matches($body,'\]\((references/[^)]+|assets/[^)]+)\)')){if(!(Test-Path -LiteralPath (Join-Path $skill $link.Groups[1].Value))){throw "Missing resource $($link.Groups[1].Value)"}}
if($body -match '\[TODO|TODO:'){throw 'Unfinished scaffold'}
Write-Output 'PASS skill identity and routed resources'
