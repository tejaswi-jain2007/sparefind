# Auto-start PostgreSQL (Docker or local Scoop PostgreSQL) if port 5432 is not listening
$pgUp = $false
try {
  $tcp = New-Object System.Net.Sockets.TcpClient("127.0.0.1", 5432)
  $tcp.Close()
  $pgUp = $true
} catch {
  $pgUp = $false
}

if (-not $pgUp) {
  if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "Starting PostgreSQL via Docker Compose..." -ForegroundColor Cyan
    docker compose up -d
  } elseif (Get-Command pg_ctl -ErrorAction SilentlyContinue) {
    $pgData = "$env:USERPROFILE\scoop\persist\postgresql\data"
    if (-not (Test-Path $pgData)) {
      $pgData = "$env:USERPROFILE\scoop\apps\postgresql\current\data"
    }
    if (Test-Path $pgData) {
      Write-Host "Starting local Scoop PostgreSQL ($pgData)..." -ForegroundColor Cyan
      pg_ctl -D $pgData -l "$pgData\logfile" start
    }
  } else {
    Write-Warning "PostgreSQL is not running on port 5432. Start PostgreSQL or Docker Desktop first."
  }
}

pnpm dev:web
