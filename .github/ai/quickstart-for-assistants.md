# Inicio Rapido para Asistentes IA

**scaffold-version: 1.0.0**

Bienvenido al proyecto meli-client. Este andamio acelera tu entendimiento del proyecto.

## Que hay aqui

| Archivo | Para que sirve |
|---|---|
| `AGENTS.md` o `CLAUDE.md` | Reglas de trabajo, flujo de arranque, definicion de terminado |
| `.github/copilot-instructions.md` | Instrucciones globales cargadas automaticamente |
| `.github/ai/session-entry-protocol.md` | Secuencia de inicio para sesiones de retorno |
| `.github/ai/knowledge-base/index.md` | Indice de conocimiento: clasifica tu tarea y carga solo el KB necesario |
| `feature_list.json` | Estado actual de funcionalidades |
| `init.sh` / `init.ps1` | Verificacion de entorno y pruebas (sh para Linux/Mac, ps1 para Windows) |

## Flujo recomendado

1. Lee `AGENTS.md` para reglas de trabajo.
2. Lee `.github/copilot-instructions.md` para restricciones globales.
3. Clasifica tu tarea en `knowledge-base/index.md` y carga el KB principal.
4. Lee `feature_list.json` para entender la funcionalidad activa.
5. Ejecuta `./init.sh` (Linux/Mac) o `./init.ps1` (Windows) antes de editar.
6. Una funcionalidad a la vez. Verifica antes de declarar terminado.

## Nota

Si el andamio se siente desactualizado, verifica `scaffold-version` aqui contra la version actual del generador.