---
name: sonarqube-es
description: Integracion con SonarQube via MCP + sonar-scanner CLI. Ejecuta analisis completo con sonar-scanner, consulta issues via MCP y guia la creacion de especificaciones OpenSpec para resolverlos.
license: MIT
metadata:
  author: harness-creator-es-plus
  version: "2.0"
---

# Integracion SonarQube

Skill operativa para que el agente ejecute el flujo completo de calidad SonarQube:
1. **Escanear** codigo con `sonar-scanner` (CLI) → genera reporte en servidor
2. **Consultar issues** via MCP SonarQube
3. **Preguntar** al usuario si quiere crear specs OpenSpec para resolverlos

**Requisito:** El servidor MCP de SonarQube debe estar configurado (`.vscode/mcp.json`, `mcp.json` raiz, o config global del usuario). Ademas, se necesita `sonar-scanner` instalado y `SONARQUBE_TOKEN` en el entorno.

---

## Deteccion Automatica

Al iniciar una sesion, verifica:

1. **Hay un servidor MCP SonarQube configurado?**
   - Busca en `.vscode/mcp.json` o `mcp.json` un servidor cuya key contenga "sonarqube"
   - Si existe, las herramientas MCP estan disponibles
   - Si no existe, esta skill esta inactiva — continua sin SonarQube

2. **Hay un project key asignado a este proyecto?**
   - Busca en `feature_list.json` → `sonarQube.projectKey`
   - Busca en `sonar-project.properties` → `sonar.projectKey`
   - Busca en `.github/ai/knowledge-base/tech-stack.md`
   - Como ultimo recurso, pregunta al usuario

3. **Hay sonar-scanner disponible?**
   - Verifica si existe `sonar-project.properties` en la raiz
   - Verifica si existe `.github/scripts/run-sonar-scanner.mjs`
   - Verifica si el comando `sonar-scanner` esta disponible en PATH
   - Si todo OK → puede ejecutar analisis completo

---

## Flujo Principal: Scan → Issues → Specs

Este es el flujo recomendado para usar SonarQube en el harness:

```
┌─────────────────────────────────────────────┐
│  1. Ejecutar sonar-scanner (CLI)            │
│     node .github/scripts/run-sonar-scanner   │
└──────────────────┬──────────────────────────┘
                   ▼
┌─────────────────────────────────────────────┐
│  2. Consultar issues via MCP                │
│     search_sonar_issues_in_projects         │
└──────────────────┬──────────────────────────┘
                   ▼
┌─────────────────────────────────────────────┐
│  3. Reportar resumen al usuario             │
│     "Se encontraron X bugs, Y code smells,  │
│      Z vulnerabilities"                     │
└──────────────────┬──────────────────────────┘
                   ▼
┌─────────────────────────────────────────────┐
│  4. Preguntar: ¿Crear specs OpenSpec?       │
│     Si → openspec-propose-es                │
│     No → continua                          │
└─────────────────────────────────────────────┘
```

### Paso a paso

1. **Ejecutar el analisis:**
   ```bash
   node .github/scripts/run-sonar-scanner.mjs
   ```
   - Lee `SONARQUBE_TOKEN` del entorno (nunca en el repo)
   - Lee configuracion de `sonar-project.properties`
   - Muestra el progreso del escaneo

2. **Esperar a que el servidor procese** (puede tomar 10-60 segundos)
   - Usa `search_my_sonarqube_projects` para confirmar que el proyecto existe

3. **Consultar issues:**
   - Usa `search_sonar_issues_in_projects` con el projectKey
   - Filtra por severidad: BLOCKER, CRITICAL, MAJOR, MINOR, INFO
   - Agrupa los resultados por tipo: BUG, VULNERABILITY, CODE_SMELL

4. **Reportar al usuario:**
   ```
   Resumen de analisis SonarQube para [projectKey]:
   - Bugs: X (Y nuevos)
   - Vulnerabilidades: X
   - Code Smells: X
   - Quality Gate: PASS / WARN / ERROR

   ? Deseas crear especificaciones OpenSpec para resolver estos issues?
   ```

5. **Si el usuario acepta:**
   - Invoca `openspec-propose-es` con la descripcion de los issues encontrados
   - El agente de propuesta creara las tasks necesarias para resolverlos

---

## Uso Durante Implementacion (por tarea)

Cuando `openspec-apply-change-es` ejecuta lint+formatter y tests por tarea, si SonarQube esta disponible:

1. Toma los archivos modificados en la tarea
2. Ejecuta `analyze_code_snippet` sobre cada archivo (especifica `language` y `scope: MAIN`)
3. Revisa los issues reportados:
   - **Sin issues nuevos**: continua normal
   - **Issues nuevos**: reportalos, sugiere correcciones, pregunta al usuario si continuar
   - **Security Hotspots**: marcalos para revision del usuario
   - **Bug**: corregir antes de continuar

### Antes de marcar "done"

Ejecuta `get_project_quality_gate_status` para verificar que el quality gate del proyecto no haya empeorado.

Registra el resultado en `feature_list.json`:

```json
"sonarQube": {
  "projectKey": "mi-proyecto",
  "qualityGate": "OK",
  "lastAnalysis": "2026-06-26T12:00:00Z",
  "lastScannerRun": "2026-06-26T12:00:00Z"
}
```

---

## Herramientas Disponibles

### MCP Tools

| Herramienta | Uso |
|---|---|
| `analyze_code_snippet` | Analizar archivos modificados (por tarea) |
| `search_sonar_issues_in_projects` | Buscar issues existentes en un proyecto (post-scan) |
| `get_project_quality_gate_status` | Verificar quality gate antes de marcar "done" |
| `search_my_sonarqube_projects` | Encontrar el project key si se desconoce |
| `change_sonar_issue_status` | Marcar issues como aceptados, falsos positivos, o reabrir |

### CLI Tools (scripts)

| Script | Uso |
|---|---|
| `.github/scripts/run-sonar-scanner.mjs` | Ejecuta sonar-scanner con token del entorno |
| `sonar-project.properties` | Configuracion del proyecto (raiz) |

---

## Interpretacion de Resultados

| Resultado | Accion |
|---|---|
| Quality Gate = OK | Continuar normal |
| Quality Gate = WARN | Revisar issues, sugerir correcciones, preguntar al usuario |
| Quality Gate = ERROR | No marcar como terminado. Reportar issues bloqueantes |
| Security Hotspot | Marcar para revision manual del usuario |
| Bug | Corregir antes de continuar |

---

## Troubleshooting

- **"Not authorized"**: El token debe ser USER token (no project token). El usuario debe regenerarlo en SonarQube.
- **sonar-scanner no encontrado**: Ejecutar `npm install -g sonarqube-scanner` o instalar el binario manualmente.
- **SONARQUBE_TOKEN no definido**: El usuario debe establecer la variable de entorno por seguridad.
- **"Project not found"**: Usar `search_my_sonarqube_projects` para encontrar el project key exacto.
- **Timeout / conexion**: Verificar que Docker esta corriendo y la URL es correcta.
- **MCP no disponible**: Continuar sin SonarQube. No es bloqueante.
