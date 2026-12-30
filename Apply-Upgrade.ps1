param([string]$Target)
$ErrorActionPreference = 'Stop'
$Source = $PSScriptRoot
if (-not $Target) { $Target = Read-Host 'Enter your EXISTING VNHotel folder path (the one with .env)' }
$Target = $Target.Trim().Trim('"')
$Target = (Resolve-Path -LiteralPath $Target).Path
if ($Target -eq $Source) { throw 'Extract the upgrade in a DIFFERENT folder, then target your old project.' }
if (-not (Test-Path -LiteralPath (Join-Path $Target '.env') -PathType Leaf)) { throw 'Existing .env not found; do not create a new one for this upgrade.' }
$package = Get-Content -Raw -LiteralPath (Join-Path $Target 'package.json') | ConvertFrom-Json
if ($package.name -ne 'vnhotel') { throw 'This is not the expected VNHotel project.' }
foreach ($migration in Get-ChildItem -LiteralPath (Join-Path $Source 'apps/api/migrations') -Filter '*.sql' | Where-Object { $_.Name -match '^00[1-8]_' }) {
    $previous = Join-Path $Target ('apps/api/migrations/' + $migration.Name)
    if (-not (Test-Path -LiteralPath $previous -PathType Leaf)) { throw ('Missing baseline migration: ' + $migration.Name) }
    # Migration digests intentionally normalize newlines (as db.js does).
    $oldText = [System.IO.File]::ReadAllText($previous).Replace("`r",'').Trim()
    $newText = [System.IO.File]::ReadAllText($migration.FullName).Replace("`r",'').Trim()
    if ($oldText -cne $newText) { throw ('Baseline migration differs: ' + $migration.Name) }
}
$files = @(Get-Content -LiteralPath (Join-Path $Source 'UPGRADE-FILES.txt') | Where-Object { $_.Trim() })
foreach ($file in $files) {
    if ($file -match '(^|/)\.\.|^[/\\]|:|(^|/)\.env($|\.)|(^|/)node_modules(/|$)') { throw ('Invalid upgrade path: ' + $file) }
    if (-not (Test-Path -LiteralPath (Join-Path $Source $file) -PathType Leaf)) { throw ('Missing upgrade file: ' + $file) }
}
Write-Host "Target: $Target"
Write-Host ('Will back up and copy ' + $files.Count + ' files. Stop the running server first.')
Write-Host 'This script does not touch .env, node_modules or SQL Server.'
foreach ($file in $files) { Write-Host ('  ' + $file) }
if ((Read-Host 'Type YES to continue') -cne 'YES') { Write-Host 'Cancelled; nothing changed.'; exit }
$backup = Join-Path (Split-Path $Target -Parent) ((Split-Path $Target -Leaf) + '-source-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $backup | Out-Null
$newFiles = @()
# Back up every affected file before changing any.
foreach ($file in $files) {
    $dest = Join-Path $Target $file
    if (Test-Path -LiteralPath $dest -PathType Leaf) {
        $save = Join-Path $backup $file
        New-Item -ItemType Directory -Path (Split-Path $save -Parent) -Force | Out-Null
        Copy-Item -LiteralPath $dest -Destination $save -Force
    } else { $newFiles += $file }
}
$newFiles | Set-Content -LiteralPath (Join-Path $backup 'new-files.txt') -Encoding UTF8
foreach ($file in $files) {
    $dest = Join-Path $Target $file
    New-Item -ItemType Directory -Path (Split-Path $dest -Parent) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $Source $file) -Destination $dest -Force
}
Write-Host "Upgrade copied. Backup: $backup"
Write-Host 'Open the existing project in VS Code; run npm.cmd run dev. No new migration in 3.4.'
