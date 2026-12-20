# This test is scoped to a fresh release folder under the project's build tree.
param([Parameter(Mandatory=$true)][string]$Base, [Parameter(Mandatory=$true)][string]$Output)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\build')).ProviderPath
$folder = (Resolve-Path -LiteralPath $Base).ProviderPath
$file = [System.IO.Path]::GetFullPath($Output)
if (-not $folder.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase) -or -not $file.StartsWith($root+'\',[StringComparison]::OrdinalIgnoreCase)) {throw 'This test only runs in build'}
$exe = (Resolve-Path -LiteralPath (Join-Path $folder 'Silicon Universe.exe')).ProviderPath
if (!(Test-Path -LiteralPath (Join-Path $folder 'Start.cmd'))) {throw 'Missing Start.cmd'}
function Get-ReleaseProcesses {
  Get-Process -Name 'Silicon Universe' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }
}
if (Get-ReleaseProcesses) {throw 'Test copy is already active'}
$wasProfile=$env:SU_TEST_PROFILE
$wasWindow=$env:SU_WINDOWED
$profileFolder = Join-Path $root ('launch-'+[guid]::NewGuid().ToString()+'\su-test-profile')
$null=New-Item -ItemType Directory -Path $profileFolder
$env:SU_TEST_PROFILE=$profileFolder
$env:SU_WINDOWED='1'
$main=$null
try {
 $start=[datetime]::UtcNow
 $process=Start-Process -FilePath $env:ComSpec -ArgumentList '/d','/c','Start.cmd' -WorkingDirectory $folder -WindowStyle Hidden -PassThru
 if (!$process.WaitForExit(10000) -or $process.ExitCode -ne 0) {throw 'Launcher did not exit normally'}
 for($index=0;$index -lt 120;$index++) {
   $main=Get-ReleaseProcesses | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like '*Silicon Universe*' } | Select-Object -First 1
   if ($null -ne $main) {break}
   Start-Sleep -Milliseconds 250
 }
 if (!$main) {throw 'No titled main window found'}
 $main.Refresh()
 $status=[ordered]@{file='Start.cmd';startedUTC=$start.ToString('o');exitCode=$process.ExitCode;title=$main.MainWindowTitle;responding=$main.Responding;version=(Get-Item -LiteralPath $exe).VersionInfo.ProductVersion;profileCreated=$false;closedNormally=$false}
 if (!$main.Responding) {throw 'Window is not responding'}
}finally{
 if ($main -and !$main.HasExited -and $main.Path -eq $exe) {
   $close=$main.CloseMainWindow()
   if ($status) {$status.closedNormally=($close -and $main.WaitForExit(12000))}
 }
 $env:SU_TEST_PROFILE=$wasProfile
 $env:SU_WINDOWED=$wasWindow
}
$status.profileCreated=(Test-Path -LiteralPath (Join-Path $profileFolder 'Local Storage')) -and (Test-Path -LiteralPath (Join-Path $profileFolder 'Local State'))
$status | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath $file
$status | ConvertTo-Json
if (!$status.profileCreated -or !$status.version) {throw 'Missing profile or version'}
if (!$status.closedNormally) {throw 'Close operation needs checking'}

