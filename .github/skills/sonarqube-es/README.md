# SonarQube ES — Skill de Integracion

Skill para que el agente del harness use **SonarQube via MCP + sonar-scanner CLI** para analizar calidad y seguridad de codigo.

## Instalacion

### 1. Configura el MCP

Agrega la configuracion MCP en tu `mcp.json` (`.vscode/mcp.json` o raiz del proyecto):


```json
{
  "inputs": [],
  "servers": {
    "sonarqube": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "--init",
        "--pull=always",
        "-e", "SONARQUBE_TOKEN",
        "-e", "SONARQUBE_ORG",
        "-e", "SONARQUBE_URL",
        "sonarsource/sonarqube-mcp"
      ],
      "env": {
        "SONARQUBE_TOKEN": "sqp_tu_token_aqui",
        "SONARQUBE_ORG": "tu-organizacion",
        "SONARQUBE_URL": "https://tu-sonarqube.com"
      }
    }
  }
}
```

### 2. Instala sonar-scanner

```bash
# Via npm (recomendado)
npm install -g sonarqube-scanner

# O descarga el binario desde:
# https://docs.sonarsource.com/sonarqube/latest/analyzing-source-code/scanners/sonarscanner/
```

### 3. Configura variables de entorno

```bash
# PowerShell
$env:SONARQUBE_TOKEN="sqp_tu_token_aqui"
$env:SONARQUBE_URL="https://tu-sonarqube.com"

# Bash
export SONARQUBE_TOKEN="sqp_tu_token_aqui"
export SONARQUBE_URL="https://tu-sonarqube.com"
```

### 4. Revisa sonar-project.properties

El archivo `sonar-project.properties` en la raiz del proyecto contiene la configuracion del analisis. El token se lee de la variable de entorno por seguridad.

## Flujo de Uso

### Analisis completo (Scan → Issues → Specs)

```bash
# 1. Ejecutar el analisis
node .github/scripts/run-sonar-scanner.mjs

# 2. El agente consulta los issues via MCP
# 3. El agente pregunta si crear specs OpenSpec para resolverlos
```

### Durante implementacion (por tarea)

El agente usa `analyze_code_snippet` via MCP en cada archivo modificado.

## Requisitos

- Docker instalado y corriendo (para MCP)
- Token de usuario (USER token) de SonarQube
- URL del servidor SonarQube
- sonar-scanner instalado (para analisis completo)
- Variable de entorno `SONARQUBE_TOKEN` definida

## Activacion

La skill se activa automaticamente cuando el agente detecta que el MCP SonarQube esta configurado. No requiere acciones manuales.

## Compatibilidad

- Funciona con SonarQube Server y SonarQube Cloud
- Requiere el MCP Server oficial (`sonarsource/sonarqube-mcp`)
- sonar-scanner compatible con cualquier version de SonarQube 9+