$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$redisDir = Join-Path $root "tools\redis"
New-Item -ItemType Directory -Force -Path $redisDir | Out-Null

if (Test-Path (Join-Path $redisDir "redis-server.exe")) {
  Write-Host "Portable Redis already present in tools/redis"
  exit 0
}

$zip = Join-Path $redisDir "redis.zip"
$url = "https://github.com/tporadowski/redis/releases/download/v5.0.14.1/Redis-x64-5.0.14.1.zip"

Write-Host "Downloading Redis 5.0.14 for Windows..."
Invoke-WebRequest -Uri $url -OutFile $zip
Expand-Archive -Path $zip -DestinationPath $redisDir -Force
Remove-Item $zip
Write-Host "Redis ready in tools/redis"
