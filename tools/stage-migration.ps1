param([switch]$Existing)
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $work=[IO.Path]::GetFullPath("$PSScriptRoot\..\..\..\work")
    $repo=Join-Path $work 'repo'
    $java=Join-Path $work 'jdk21.0.13_1\bin\java.exe'
    $jars=@(
      (Join-Path $repo 'org\postgresql\postgresql\42.7.10\postgresql-42.7.10.jar'),
      (Join-Path $repo 'org\flywaydb\flyway-core\11.7.2\flyway-core-11.7.2.jar')
    )
    $jars+=Get-ChildItem -LiteralPath (Join-Path $repo 'com\fasterxml\jackson\core') -Recurse -File -Filter '*.jar' | Select-Object -ExpandProperty FullName
    $cp=(@((Join-Path (Get-Location).Path 'backend\target\classes'))+$jars)-join ';'
    if($Existing){& $java -cp $cp 'tools\StageMigration.java' --rehearse-existing}
    else{& $java -cp $cp 'tools\StageMigration.java'}
    if($LASTEXITCODE -ne 0){throw 'Migration rehearsal failed'}
} finally {Pop-Location}

