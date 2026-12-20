# Execute the supplied build scripts in a clean copy of an extracted source package.
param([Parameter(Mandatory=$true)][string]$Verification)
$ErrorActionPreference='Stop'
$buildRoot=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\build')).ProviderPath
$parent=(Resolve-Path -LiteralPath $Verification).ProviderPath
if (!$parent.StartsWith($buildRoot+'\',[StringComparison]::OrdinalIgnoreCase)) {throw 'Requires an extracted archive in build'}
$source=(Resolve-Path -LiteralPath (Join-Path $parent 'source\Silicon-Universe')).ProviderPath
$isolated=Join-Path $parent '重建 源码\Silicon-Universe'
if(Test-Path -LiteralPath $isolated) {throw 'Use a new validation folder. This copy already exists.'}
$null=New-Item -Path $isolated -ItemType Directory
foreach($entry in Get-ChildItem -Force -LiteralPath $source) {
 if ($entry.Name -in @('node_modules','build','release')) {continue}
 Copy-Item -LiteralPath $entry.FullName -Destination $isolated -Recurse
}
$stat=[ordered]@{began=[datetime]::UtcNow.ToString('o');installed=$false;rebuilt=$false;passed=0;node=(node -v);npm=(npm.cmd -v)}
Push-Location -LiteralPath $isolated
try {
 & .\Install.cmd *> (Join-Path $parent 'install.log')
 if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath 'node_modules\electron\dist\electron.exe')) {throw 'Install.cmd failed'}
 $stat.installed=$true
 & .\Rebuild.cmd *> (Join-Path $parent 'rebuild.log')
 if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath 'release\Silicon-Universe-win-x64\Silicon Universe.exe')) {throw 'Rebuild.cmd failed'}
 $stat.rebuilt=$true
 $report=Get-Content -LiteralPath (Join-Path $parent 'rebuild.log') -Raw -Encoding utf8
 if ($report -match 'pass\s+(\d+)') { $stat.passed=[int]$Matches[1] }
 if ($stat.passed -lt 80) {throw 'Missing unit results in rebuild.log'}
} finally {
 Pop-Location
 $stat.finished=[datetime]::UtcNow.ToString('o')
 $stat | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $parent 'build.json')
 $stat|ConvertTo-Json
}

