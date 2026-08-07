$processes = Get-Process -Name "redis-server" -ErrorAction SilentlyContinue
if (-not $processes) {
  Write-Host "Redis is not running."
  exit 0
}

$processes | Stop-Process -Force
Write-Host "Redis stopped."
