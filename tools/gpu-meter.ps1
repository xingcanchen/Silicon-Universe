param([int]$GpuProcess,[int]$Seconds=90)
$ErrorActionPreference='Stop'
$prefix="pid_" + $GpuProcess + "_"
$paths=@("\GPU Process Memory($prefix*)\Dedicated Usage","\GPU Engine($prefix*)\Utilization Percentage")
Get-Counter -Counter $paths -SampleInterval 1 -MaxSamples $Seconds | ForEach-Object {
 $mem=0.0
 $engine=0.0
 $engine3d=0.0
 foreach($counter in $_.CounterSamples) {
  if (!($counter.InstanceName.StartsWith($prefix))) {continue}
  if ($counter.Path -match 'dedicated usage') {$mem+=$counter.CookedValue}
  if ($counter.Path -match 'utilization percentage') {
   $engine=[Math]::Max($engine,$counter.CookedValue)
   if ($counter.InstanceName -match 'engtype_3d') {$engine3d=[Math]::Max($engine3d,$counter.CookedValue)}
  }
 }
 [Console]::WriteLine(([ordered]@{
  epoch=[DateTimeOffset]::Now.ToUnixTimeMilliseconds()
  gpu=[math]::Round($engine,2)
  gpu3D=[math]::Round($engine3d,2)
  dedicatedMiB=[math]::Round($mem/1MB,2)
 } | ConvertTo-Json -Compress))
}
