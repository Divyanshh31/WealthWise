$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$jar = Join-Path $root 'backend\target\backend-1.0.0-SNAPSHOT.jar'
$java = [IO.Path]::GetFullPath("$root\..\..\work\jdk21.0.13_1\bin\java.exe")
Get-CimInstance Win32_Process -Filter "Name='java.exe'" | Where-Object {
    $_.ExecutablePath -eq $java -and $_.CommandLine -and $_.CommandLine.Contains($jar)
} | ForEach-Object { Stop-Process -Id $_.ProcessId -ErrorAction Stop }
& "$root\dev.ps1" stop
