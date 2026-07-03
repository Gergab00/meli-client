#!/bin/bash
set -e

echo "=== Inicializacion del Harness ==="

echo "=== npm install ==="
npm install

echo "=== npm test ==="
npm test

echo "=== Verificacion Completa ==="
echo ""
echo "Siguientes pasos:"
echo "1. Lee feature_list.json para ver el estado actual de funcionalidades"
echo "2. Elige UNA funcionalidad sin terminar para trabajar"
echo "3. Implementa solo esa funcionalidad"
echo "4. Vuelve a ejecutar la verificacion antes de declarar terminado"
