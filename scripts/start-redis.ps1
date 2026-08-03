$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$redisDir = Join-Path $root "tools\redis"
$server = Join-Path $redisDir "redis-server.exe"
$config = Join-Path $redisDir "redis.dev.conf"
$pidFile = Join-Path $redisDir "redis.dev.pid"

if (-not (Test-Path $server)) {
  Write-Error "Redis not found at $server. Run: pnpm run redis:setup"
  exit 1
}

$existing = Get-Process -Name "redis-server" -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "Redis is already running (PID $($existing.Id))"
  exit 0
}

Start-Process -FilePath $server -ArgumentList $config -WorkingDirectory $redisDir -WindowStyle Hidden
Start-Sleep -Seconds 1

& (Join-Path $redisDir "redis-cli.exe") -h 127.0.0.1 -p 6379 ping
Write-Host "Redis started on redis://127.0.0.1:6379"
