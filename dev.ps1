param([ValidateSet('start','stop','build','test','db','run')][string]$Task='start')
$ErrorActionPreference='Stop'
$tools=[IO.Path]::GetFullPath("$PSScriptRoot\..\..\work")
$env:JAVA_HOME="$tools\jdk21.0.13_1"
$java="$env:JAVA_HOME\bin\java.exe"
$pg="$tools\pg\bin"
if (Test-Path "$tools\qwen.gguf") { $env:WW_GGUF="$tools\qwen.gguf" }
$local="$PSScriptRoot\.local"
$repo="$tools\repo"
$driver="$repo\org\postgresql\postgresql\42.7.10\postgresql-42.7.10.jar"
function Confirm-Command {
    if ($LASTEXITCODE -ne 0) { throw "Command failed with code $LASTEXITCODE" }
}
if ($Task -in 'start','test','build') {
    $goal=if ($Task -eq 'test') {'test'} else {'package'}
    & "$tools\apache-maven-3.9.11\bin\mvn.cmd" -B -ntp "-Dmaven.repo.local=$repo" -f "$PSScriptRoot\backend\pom.xml" $goal
    Confirm-Command
    if ($Task -ne 'start') { return }
}
New-Item -Force -ItemType Directory $local | Out-Null
Push-Location $local
try {
    if ($Task -eq 'stop') {
        if (Test-Path 'postgres17\postmaster.pid') {
            & "$pg\pg_ctl.exe" -D postgres17 -w -m fast stop
            Confirm-Command
        }
        return
    }
    foreach ($file in 'admin.txt','app.txt') {
        if (!(Test-Path $file)) {
            if (Test-Path 'postgres17\PG_VERSION') { throw "Missing local database password file." }
            $bytes = New-Object byte[] 32
            $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
            $rng.GetBytes($bytes)
            $rng.Dispose()
            [BitConverter]::ToString($bytes).Replace('-','') | Set-Content -Encoding ascii $file
        }
    }
    if (!(Test-Path 'postgres17\PG_VERSION')) {
        & "$pg\initdb.exe" -D postgres17 -U ww_admin -E UTF8 --locale=C --auth=scram-sha-256 --pwfile=admin.txt
        Confirm-Command
    }
    & "$pg\pg_ctl.exe" -D postgres17 status | Out-Null
    if ($LASTEXITCODE -ne 0) {
        & "$pg\pg_ctl.exe" -D postgres17 -l postgres.log -o '-h 127.0.0.1 -p 55432' -w start
        Confirm-Command
    }
    & $java -cp $driver "$PSScriptRoot\tools\Provision.java"
    Confirm-Command
    if ($Task -eq 'db') { return }
    $env:DB_PASSWORD=(Get-Content -Raw app.txt).Trim()
    if (!$env:SPRING_PROFILES_ACTIVE) { $env:SPRING_PROFILES_ACTIVE='dev' }
    & $java -jar "$PSScriptRoot\backend\target\backend-1.0.0-SNAPSHOT.jar"
    Confirm-Command
} finally {
    $env:DB_PASSWORD=$null
    Pop-Location
}

