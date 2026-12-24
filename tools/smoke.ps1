$ErrorActionPreference = 'Stop'
$base='http://127.0.0.1:8080'
if ((Invoke-RestMethod "$base/health").status -ne 'UP') {throw 'Database unavailable'}
$account=@{email=([Guid]::NewGuid().ToString()+'@example.test');password=[Guid]::NewGuid().ToString()} | ConvertTo-Json
Invoke-RestMethod "$base/api/auth/register" -Method Post -ContentType application/json -Body $account | Out-Null
$login=Invoke-RestMethod "$base/api/auth/login" -Method Post -ContentType application/json -Body $account
$headers=@{Authorization="Bearer $($login.accessToken)"}
$entry='{"amount":125.75,"currency":"INR","description":"Sample fare","kind":"EXPENSE","date":"2026-12-24"}'
Invoke-RestMethod "$base/api/transactions" -Headers $headers -Method Post -ContentType application/json -Body $entry | Out-Null
Invoke-RestMethod "$base/api/me/preferences" -Headers $headers -Method Put -ContentType application/json -Body '{"language":"hi-IN","currency":"USD"}' | Out-Null
$me=Invoke-RestMethod "$base/api/me" -Headers $headers
$totals=Invoke-RestMethod "$base/api/summary?month=2026-12" -Headers $headers
if ($me.language -ne 'hi-IN' -or $me.currency -ne 'USD' -or $totals[0].currency -ne 'INR' -or $totals[0].net -ne -125.75) {throw 'Unexpected profile or summary'}
Write-Output 'PASS: database, registration, login, preferences, INR ledger and monthly totals.'
