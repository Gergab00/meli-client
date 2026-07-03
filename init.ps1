param()

$ErrorActionPreference = "Stop"

Write-Host "=== Inicializacion del Harness ==="

Write-Host "=== npm install ==="
npm install

Write-Host "=== npm test ==="
npm test

Write-Host "=== Verificacion Completa ==="
Write-Host ""
Write-Host "Siguientes pasos:"
Write-Host "1. Lee feature_list.json para ver el estado actual de funcionalidades"
Write-Host "2. Elige UNA funcionalidad sin terminar para trabajar"
Write-Host "3. Implementa solo esa funcionalidad"
Write-Host "4. Vuelve a ejecutar la verificacion antes de declarar terminado"
