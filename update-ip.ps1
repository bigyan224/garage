# Updates EXPO_PUBLIC_API_BASE_URL in mobile/.env.local with this machine's
# current LAN IPv4 address and the backend's actual PORT, so the phone app
# always reaches the dev backend without manual IP edits.
# Creates mobile/.env.local from .env.example when missing (first run).

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$envLocalPath = Join-Path $root 'mobile\.env.local'
$envExamplePath = Join-Path $root 'mobile\.env.example'
$backendEnvPath = Join-Path $root 'backend\.env'

# 1. Find current LAN IPv4: prefer the "WiFi" adapter, else first active NIC.
$wifiIP = $null
$lines = (ipconfig) -split "`n"
$inWiFi = $false
foreach ($line in $lines) {
    if ($line -match 'Wireless LAN adapter WiFi:') { $inWiFi = $true }
    elseif ($inWiFi -and $line -match '^[A-Za-z]' -and $line -match 'adapter') { $inWiFi = $false }
    if ($inWiFi -and $line -match 'IPv4 Address') {
        $wifiIP = ($line -replace '.*:\s*', '') -replace '\s*\(.*', ''
        break
    }
}
if (-not $wifiIP -or $wifiIP -eq '127.0.0.1' -or $wifiIP -like '169.254.*') {
    $wifiIP = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
        Select-Object -ExpandProperty IPAddress -First 1
}
if (-not $wifiIP) {
    Write-Host 'Could not find a LAN IPv4 address. Skipping update.'
    exit 1
}
Write-Host "Found LAN IP: $wifiIP"

# 2. Read backend PORT from backend/.env (fallback 5000).
$port = '5000'
if (Test-Path -LiteralPath $backendEnvPath) {
    $m = Select-String -Path $backendEnvPath -Pattern '^\s*PORT\s*=\s*(\d+)\s*$' | Select-Object -First 1
    if ($m) { $port = $m.Matches[0].Groups[1].Value }
}
Write-Host "Backend port: $port"

# 3. Write EXPO_PUBLIC_API_BASE_URL into mobile/.env.local
#    (replace the existing line, or append when missing).
$newUrl = "http://${wifiIP}:${port}/api/v1"
if (-not (Test-Path -LiteralPath $envLocalPath)) {
    if (Test-Path -LiteralPath $envExamplePath) {
        Copy-Item -LiteralPath $envExamplePath -Destination $envLocalPath
        Write-Host 'Created mobile/.env.local from .env.example'
    } else {
        New-Item -ItemType File -Path $envLocalPath -Force | Out-Null
    }
}
$content = [System.IO.File]::ReadAllText($envLocalPath, [System.Text.Encoding]::UTF8)
$pattern = '(?m)^EXPO_PUBLIC_API_BASE_URL=.*$'
$line = "EXPO_PUBLIC_API_BASE_URL=$newUrl"
if ($content -match $pattern) {
    $content = $content -replace $pattern, $line
} else {
    if ($content -and -not $content.EndsWith("`n")) { $content += "`n" }
    $content += "$line`n"
}
[System.IO.File]::WriteAllText($envLocalPath, $content, [System.Text.UTF8Encoding]::new($false))
Write-Host "Updated EXPO_PUBLIC_API_BASE_URL to: $newUrl"
