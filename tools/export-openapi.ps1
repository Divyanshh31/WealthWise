$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$out=Join-Path $root 'openapi.json'
$response=Invoke-WebRequest -Uri 'http://127.0.0.1:8080/v3/api-docs' -TimeoutSec 25
$document=$response.Content | ConvertFrom-Json -AsHashtable
foreach($path in '/api/v1/transactions','/api/v1/transactions/{id}','/api/v1/goals','/api/v1/exchange-rates','/api/v1/dashboard','/api/v1/family/transfer','/api/v1/assistant/ask/stream','/api/v1/statements/preview','/api/v1/notifications','/api/v1/scenarios'){
    if(!$document.paths.Contains($path)){throw "Missing OpenAPI contract: $path"}
}
if(!$document.components.schemas.Contains('TransactionRow')){throw 'Typed transaction row missing'}
$response.Content | Set-Content -LiteralPath $out -Encoding utf8
Write-Output "PASS OpenAPI export: $($document.paths.Count) documented routes"

