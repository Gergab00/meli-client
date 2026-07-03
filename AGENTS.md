# AGENTS.md

Harness del proyecto para desarrollo confiable asistido por agentes en un codebase node.

## Flujo de Arranque

Antes de escribir codigo:

1. **Confirma el directorio de trabajo** con `pwd`
2. **Lee este archivo** completo
3. **Lee la documentacion del proyecto si existe** (`docs/ARCHITECTURE.md`, `docs/PRODUCT.md`, README o equivalente)
4. **Si existe `.github/ai/`**, carga el andamio de conocimiento IA:
   - Lee `.github/copilot-instructions.md` para reglas globales
   - Lee `.github/ai/session-entry-protocol.md` para la secuencia de inicio
   - Lee `.github/ai/knowledge-base/index.md` para clasificar la tarea y cargar solo el KB relevante
   - Si la confianza del KB es >= 0.90, puedes saltar la lectura de archivos fuente
5. **Ejecuta `./init.sh` (Linux/Mac) o `./init.ps1` (Windows)** para verificar que el entorno este sano
6. **Filtra `feature_list.json` segun tu objetivo** usando `scripts/filter-features.mjs`:
   - `node scripts/filter-features.mjs` — lista completa
   - `node scripts/filter-features.mjs --tags feature` — solo features de tipo "feature"
   - `node scripts/filter-features.mjs --in-progress` — solo las en curso
   - `node scripts/filter-features.mjs --blocked --tags bug` — bugs bloqueados
7. **Revisa commits recientes** con `git log --oneline -5`
8. **Si existe `.github/skills/openspec-*/`**, carga las skills OpenSpec disponibles:
   - `.github/skills/openspec-explore-es/SKILL.md` — modo exploracion para pensar e investigar
   - `.github/skills/openspec-propose-es/SKILL.md` — crear propuestas de cambio con artefactos
   - `.github/skills/openspec-apply-change-es/SKILL.md` — implementar tareas de un cambio
   - `.github/skills/openspec-archive-change-es/SKILL.md` — archivar cambios completados
   - `.github/skills/openspec-sync-specs-es/SKILL.md` — sincronizar delta specs con specs principales
9. **Si existe `openspec/`**, revisa `openspec/config.yaml` para la configuracion del flujo OpenSpec y el arbol `openspec/changes/` para cambios activos/archivados, y `openspec/specs/` para las especificaciones maestras.
10. **Si existe `.github/skills/sonarqube-es/SKILL.md`**, carga la skill de integracion SonarQube y sigue sus instrucciones para analisis de calidad de codigo.

## Flujo Integrado Harness + OpenSpec

Cuando el usuario solicita una nueva funcion, cambio o correccion, sigue este flujo:

```
1. Harness: Elige feature de feature_list.json (o la mas relevante), si nohay crea uno consecutivo en balnco
       ↓
2. OpenSpec: /opsx:explore — Explora con el andamio IA y el codebase
   → Produce Output de Exploracion estructurado
       ↓
3. OpenSpec: /opsx:propose — Crea cambio con proposal, design, tasks
   → Harness: Actualiza feature_list.json + specRef + progress.md
       ↓
4. Agente: Muestra el spec al usuario para revision
   ┌─ Usuario solicita cambios → /opsx:sync-specs o /opsx:apply
   └─ Usuario aprueba ejecucion → continua al paso 5
       ↓
5. OpenSpec: /opsx:apply — Implementa tareas una por una
   → Harness: init.sh al INICIO (verificacion completa) + init.sh al FINAL (verificacion completa)
   → Por tarea: lint+formatter antes/despues + ejecuta SOLO tests de la tarea
   → Por tarea (si SonarQube disponible): carga skill sonarqube-es y sigue sus instrucciones
   → Harness: feature_list.json → status "in-review", sonarQube global actualizado
       ↓
6. Agente: Muestra resultado al usuario para revision
   ┌─ Usuario no aprueba → corrige con skill correspondiente → vuelve a 5
   └─ Usuario aprueba → continua al paso 7
       ↓
7. OpenSpec: /opsx:archive — Archiva el cambio
   → Harness: feature_list.json → status "done" + evidence
   → Harness: progress.md + session-handoff actualizados
```

### Guia rapida de que skill usar

| Cuando... | Usa... |
|---|---|
| Investigar, aclarar requisitos, explorar opciones | `/opsx:explore` |
| Formalizar una idea como cambio con proposal + design + tasks (incluye tests) | `/opsx:propose` |
| Implementar tareas de un cambio ya creado (lint+fmt entre tareas, tests especificos) | `/opsx:apply` |
| Revisar trabajo completado (el usuario decide si aprueba) | Revisar feature_list.json → `in-review` |
| Archivar cambio completado y cerrar funcionalidad | `/opsx:archive` |
| Sincronizar delta specs con specs maestros | `/opsx:sync-specs` |
| Verificar calidad de codigo con SonarQube (si configurado) | Revisar `feature_list.json` → `sonarQube` o cargar skill sonarqube-es |

Si la verificacion base esta fallando, repara eso primero antes de agregar nuevo alcance.

## Reglas de Trabajo

- **Una funcionalidad a la vez**: Elige exactamente una funcionalidad sin terminar de `feature_list.json` (usando el script `scripts/filter-features.mjs` si necesitas filtrar por tags o estado)
- **Verificacion requerida**: No declares terminado sin ejecutar los comandos de verificacion
- **Tests especificos por tarea**: Cada tarea ejecuta solo sus tests, no la suite completa. La suite completa se ejecuta via init.sh al inicio y final del spec.
- **Lint/Formatter entre tareas**: Ejecuta lint y formatter antes y despues de cada tarea
- **Estado `in-review`**: Cuando implementes un cambio via OpenSpec, el feature queda en `in-review` hasta que el usuario apruebe
- **Calidad SonarQube (si configurado)**: Si existe `.github/skills/sonarqube-es/`, carga la skill y sigue sus instrucciones. No bloquees el flujo si SonarQube no esta disponible.
- **Actualiza artefactos**: Antes de cerrar la sesion, actualiza `progress.md` y `feature_list.json` (incluyendo los `tags` si aplica, y la seccion `sonarQube` global si hay analisis)
- **Manten el alcance**: No modifiques archivos no relacionados con la funcionalidad actual
- **Deja estado limpio**: La siguiente sesion debe poder ejecutar `./init.sh` o `./init.ps1` de inmediato

## Artefactos Requeridos

- `feature_list.json` - Rastreador de estado de funcionalidades (fuente de verdad); cada feature incluye `tags` (feature, bug, doc, refactor, chore, testing, verification, setup, lifecycle, ui, api, backend, frontend, performance, security, enhancement), `status` (not-started, in-progress, blocked, in-review, done), `dependencies` y `evidence`
- `progress.md` - Registro de continuidad de sesion
- `init.sh` (Linux/Mac) o `init.ps1` (Windows) - Ruta estandar de arranque y verificacion
- `session-handoff.md` - Opcional, para sesiones mas grandes

## Definicion de Terminado

Una funcionalidad esta terminada solo cuando TODO lo siguiente es verdadero:

- [ ] El comportamiento objetivo esta implementado
- [ ] La verificacion requerida realmente se ejecuto (tests / lint / type-check)
- [ ] La evidencia quedo registrada en `feature_list.json` o `progress.md`
- [ ] El repositorio sigue siendo reiniciable desde la ruta estandar de arranque

## Cierre de Sesion

Antes de terminar una sesion:

1. Actualiza `progress.md` con el estado actual
2. Actualiza `feature_list.json` con el nuevo estado de la funcionalidad
3. Registra cualquier riesgo o bloqueo sin resolver
4. Haz commit con un mensaje descriptivo cuando el trabajo este en estado seguro
5. Deja el repo lo bastante limpio para que la siguiente sesion ejecute `./init.sh` (Linux/Mac) o `./init.ps1` (Windows) de inmediato

## Comandos de Verificacion

```
# Verificacion completa (recomendada)
./init.sh (Linux/Mac) o ./init.ps1 (Windows)

# Tests especificos de una feature
./init.sh feat-002
./init.ps1 -FeatId feat-002
SPEC_ID=my-change ./init.sh
```

Revisiones requeridas:
- `npm install`
- `npm test`

## Escalamiento

Si encuentras:
- **Decisiones de arquitectura**: Consulta la documentacion de arquitectura si existe; si no, pregunta al usuario
- **Requisitos poco claros**: Revisa docs de producto/requisitos si existen; si no, pregunta al usuario
- **Fallas repetidas de pruebas**: Actualiza el progreso y marca para revision humana
- **Ambiguedad de alcance**: Relee `feature_list.json` para la definicion de terminado
