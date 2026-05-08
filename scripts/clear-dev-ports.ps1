$ports = @(3000, 3001, 4000)
$processIds = @()

foreach ($port in $ports) {
  $connections = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
  if ($connections) {
    $processIds += $connections | Select-Object -ExpandProperty OwningProcess
  }
}

$uniqueProcessIds = $processIds | Sort-Object -Unique

foreach ($processId in $uniqueProcessIds) {
  if ($processId) {
    Stop-Process -Id $processId -Force -ErrorAction SilentlyContinue
  }
}
