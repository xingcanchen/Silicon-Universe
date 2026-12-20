# Run from project root with all raw clips built. Avoid benchmark interference.
$ErrorActionPreference="Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$env:OPENBLAS_NUM_THREADS="2"
if (!(Test-Path -LiteralPath "film/public/clips/silicon.mp4")) {throw "Need the macro clip"}
node tools/perf.mjs *> build/perf.log
if ($LASTEXITCODE -ne 0){Write-Warning "Review build/perf.log"}
foreach ($edition in @("trailer","demo")){
 Push-Location -LiteralPath film
 $env:NODE_OPTIONS="--require=./loopback.cjs"
 npm.cmd run $edition *> "../build/render-$edition.log"
 $result=$LASTEXITCODE
 Remove-Item -LiteralPath Env:NODE_OPTIONS
 Pop-Location
 if ($result -ne 0){Write-Warning "Inspect render log for $edition";continue}
 if($edition -eq "trailer"){python tools/master-trailer.py; if($LASTEXITCODE -ne 0){throw "Trailer transfer failed"}}
 python tools/check-films.py $edition *> "build/check-$edition.log"
 if($edition -eq "trailer"){node tools/site.mjs *> build/site.log}
}
Write-Output "Inspect build logs and evidence/film checks."

