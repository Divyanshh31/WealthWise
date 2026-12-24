$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $work=[IO.Path]::GetFullPath("$PSScriptRoot\..\..\..\work")
    $repo=Join-Path $work 'repo'
    $java=Join-Path $work 'jdk21.0.13_1\bin\java.exe'
    $cp=(@((Join-Path (Get-Location).Path 'backend\target\classes'),(Join-Path $repo 'org\postgresql\postgresql\42.7.10\postgresql-42.7.10.jar'),(Join-Path $repo 'org\flywaydb\flyway-core\11.7.2\flyway-core-11.7.2.jar')))-join ';'
    & $java -cp $cp 'tools\StageV6.java'
    if($LASTEXITCODE -ne 0){throw 'V6 rehearsal failed'}
} finally {Pop-Location}

