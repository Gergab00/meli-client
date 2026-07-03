#!/usr/bin/env node
/**
 * run-sonar-scanner.mjs
 * ----------------------
 * Ejecuta sonar-scanner con configuracion desde sonar-project.properties
 * y lee el token desde variable de entorno por seguridad.
 *
 * Uso:
 *   node scripts/run-sonar-scanner.mjs              # Usa sonar-project.properties
 *   node scripts/run-sonar-scanner.mjs --projectKey=mi-proyecto  # Override projectKey
 *   node scripts/run-sonar-scanner.mjs --dry-run     # Solo muestra el comando
 *
 * Requisitos:
 *   1. Tener sonar-scanner instalado (via npm: npm install -g sonarqube-scanner)
 *      o tener el binario sonar-scanner disponible en PATH.
 *   2. Tener SONARQUBE_TOKEN como variable de entorno.
 *   3. Tener SONARQUBE_URL como variable de entorno (o en sonar-project.properties).
 */

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// --- Parseo de argumentos ---
const args = {};
for (const arg of process.argv.slice(2)) {
  if (arg === '--dry-run') { args.dryRun = true; continue; }
  if (arg === '--help') { args.help = true; continue; }
  const match = arg.match(/^--(.+?)=(.*)$/);
  if (match) {
    args[match[1]] = match[2];
  }
}

if (args.help) {
  console.log(`Uso: node run-sonar-scanner.mjs [opciones]

Opciones:
  --projectKey=KEY   Sobrescribe sonar.projectKey
  --dry-run          Solo muestra el comando sin ejecutarlo
  --help             Muestra esta ayuda

Variables de entorno requeridas:
  SONARQUBE_TOKEN    Token de autenticacion (USER token)
  SONARQUBE_URL      URL del servidor SonarQube

El script lee sonar-project.properties del directorio actual.
`);
  process.exit(0);
}

// --- Leer sonar-project.properties ---
const propsPath = path.resolve(process.cwd(), 'sonar-project.properties');
const props = {};

if (existsSync(propsPath)) {
  const content = readFileSync(propsPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const rawValue = trimmed.slice(eqIdx + 1).trim();
    // Soporte para ${env:VAR_NAME}
    const envMatch = rawValue.match(/^\$\{env:(.+?)}$/);
    props[key] = envMatch ? process.env[envMatch[1]] || '' : rawValue;
  }
}

// --- Validar token ---
const token = process.env.SONARQUBE_TOKEN;
if (!token && !args.dryRun) {
  console.error('ERROR: Variable de entorno SONARQUBE_TOKEN no definida.');
  console.error('Establecela por seguridad:');
  console.error('  $env:SONARQUBE_TOKEN="sqp_tu_token" (PowerShell)');
  console.error('  export SONARQUBE_TOKEN="sqp_tu_token" (Bash)');
  process.exit(1);
}

// --- Ensamblar comando ---
const projectKey = args.projectKey || props['sonar.projectKey'];
if (!projectKey) {
  console.error('ERROR: No se encontro sonar.projectKey.');
  console.error('Definelo en sonar-project.properties o via --projectKey=KEY');
  process.exit(1);
}

const hostUrl = process.env.SONARQUBE_URL || props['sonar.host.url'];
if (!hostUrl) {
  console.error('ERROR: No se encontro SONARQUBE_URL.');
  console.error('Definelo como variable de entorno o en sonar-project.properties como sonar.host.url');
  process.exit(1);
}

const sources = props['sonar.sources'] || '.';

const command = [
  'sonar-scanner',
  `-Dsonar.projectKey=${projectKey}`,
  `-Dsonar.sources=${sources}`,
  `-Dsonar.host.url=${hostUrl}`,
  `-Dsonar.token=${token || '***'}`
].join(' \\\n  ');

console.log('=== SonarScanner Command ===');
console.log(command);
console.log('');

if (args.dryRun) {
  console.log('[DRY-RUN] Comando no ejecutado.');
  process.exit(0);
}

// --- Ejecutar ---
try {
  console.log('Ejecutando sonar-scanner...');
  execSync('sonar-scanner ' + [
    `-Dsonar.projectKey=${projectKey}`,
    `-Dsonar.sources=${sources}`,
    `-Dsonar.host.url=${hostUrl}`,
    `-Dsonar.token=${token}`
  ].join(' '), {
    cwd: process.cwd(),
    stdio: 'inherit',
    env: { ...process.env, SONARQUBE_TOKEN: token }
  });
  console.log('');
  console.log('✅ Analisis SonarQube completado exitosamente.');
  process.exit(0);
} catch (err) {
  console.error('');
  console.error('❌ Error al ejecutar sonar-scanner:');
  console.error(err.stderr?.toString() || err.message);
  process.exit(1);
}