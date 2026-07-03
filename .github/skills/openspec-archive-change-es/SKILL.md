---
name: openspec-archive-change-es
description: Archiva un cambio completado en el flujo experimental. Usala cuando el usuario quiera finalizar y archivar un cambio despues de completar la implementacion.
license: MIT
compatibility: Requiere la CLI de openspec.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.4.1"
---

**Integracion con Harness:** Al archivar el cambio, tambien finaliza la funcionalidad del harness: feature_list.json → status "done" con evidencia, progress.md actualizado.

Archiva un cambio completado en el flujo experimental.

**Entrada**: Opcionalmente especifica el nombre de un cambio. Si se omite, revisa si se puede inferir a partir del contexto de la conversacion. Si es vago o ambiguo, DEBES pedir que el usuario elija entre los cambios disponibles.

**Pasos**

1. **Si no se proporciono nombre de cambio, pide seleccion**

   Ejecuta `openspec list --json` para obtener los cambios disponibles. Usa la herramienta **AskUserQuestion** para que el usuario seleccione uno.

   Muestra solo cambios activos (que no esten archivados todavia).
   Incluye el esquema usado para cada cambio si esta disponible.

   **IMPORTANTE**: NO adivines ni selecciones un cambio automaticamente. Siempre deja que el usuario elija.

2. **Revisa el estado de finalizacion de artefactos**

   Ejecuta `openspec status --change "<name>" --json` para revisar la finalizacion de artefactos.

   Analiza el JSON para entender:
   - `schemaName`: El flujo de trabajo que se esta usando
   - `planningHome`, `changeRoot`, `artifactPaths` y `actionContext`: contexto de rutas y alcance
   - `artifacts`: Lista de artefactos con su estado (`done` u otro)

   Si el estado reporta `actionContext.mode: "workspace-planning"`, explica que el archivado del workspace no esta soportado en este segmento y DETENTE. No muevas cambios del workspace a archivos locales del repo ni edites repos vinculados.

   **Si algun artefacto no esta en `done`:**
   - Muestra una advertencia que liste los artefactos incompletos
   - Usa la herramienta **AskUserQuestion** para confirmar que el usuario quiere continuar
   - Continua si el usuario confirma

3. **Revisa el estado de finalizacion de tareas**

   Lee el archivo de tareas (normalmente `tasks.md`) para revisar si hay tareas incompletas.

   Cuenta las tareas marcadas con `- [ ]` (incompletas) contra `- [x]` (completas).

   **Si encuentras tareas incompletas:**
   - Muestra una advertencia con la cantidad de tareas incompletas
   - Usa la herramienta **AskUserQuestion** para confirmar que el usuario quiere continuar
   - Continua si el usuario confirma

   **Si no existe archivo de tareas:** Continua sin advertencia relacionada con tareas.

4. **Evalua el estado de sincronizacion de delta specs**

   Usa `artifactPaths.specs.existingOutputPaths` del JSON de estado para revisar si hay delta specs. Si no existe ninguno, continua sin pedir sincronizacion.

   **Si existen delta specs:**
   - Compara cada delta spec con su spec principal correspondiente en `openspec/specs/<capability>/spec.md`
   - Determina que cambios se aplicarian (altas, modificaciones, eliminaciones, renombres)
   - Muestra un resumen combinado antes de preguntar

   **Opciones para preguntar:**
   - Si se necesitan cambios: "Sincronizar ahora (recomendado)", "Archivar sin sincronizar"
   - Si ya esta sincronizado: "Archivar ahora", "Sincronizar de todos modos", "Cancelar"

   Si el usuario elige sincronizar, usa la herramienta Task (subagent_type: "general-purpose", prompt: "Use Skill tool to invoke openspec-sync-specs for change '<name>'. Delta spec analysis: <include the analyzed delta spec summary>"). Continua al archivado sin importar la opcion elegida.

5. **Realiza el archivado**

   Crea un directorio `archive` dentro de `planningHome.changesDir` si no existe:
   ```bash
   mkdir -p "<planningHome.changesDir>/archive"
   ```

   Genera el nombre destino usando la fecha actual: `YYYY-MM-DD-<change-name>`

   **Revisa si el destino ya existe:**
   - Si si: falla con un error y sugiere renombrar el archivo existente o usar otra fecha
   - Si no: mueve `changeRoot` al directorio archive

   ```bash
   mv "<changeRoot>" "<planningHome.changesDir>/archive/YYYY-MM-DD-<name>"
   ```

5b. **Actualiza los artefactos del Harness**

   Despues de mover el cambio a archive/, actualiza el harness:

   a. **Lee `feature_list.json`** y busca el feature cuyo `specRef` contenga el nombre del cambio archivado.

   b. **Actualiza el feature**:
      - `status`: cambia de `"in-review"` a `"done"`
      - `evidence`: pobla con: "Archivado: [fecha actual]. Cambio: `<name>`. Verificacion: init.sh ejecutado correctamente. Feature implementada segun spec."
      - Si el feature ya estaba `"done"`, no lo modifiques.
      - Si estaba en otro estado (`"in-progress"`, `"not-started"`, `"blocked"`), muestra advertencia pero actualiza igual (el usuario confirmo).

   c. **Actualiza `progress.md`**: agrega una entrada de finalizacion:
      - Funcionalidad marcada como completada
      - Cambio OpenSpec archivado
      - Evidencia de verificacion registrada
      - Proximo feature recomendado (si hay mas en feature_list.json)

   d. **Si existe `session-handoff.md`**: actualiza la seccion de notas para reflejar que el cambio esta archivado y la funcionalidad completada. Si no hay mas trabajo pendiente, sugiere que la sesion puede cerrarse.

   e. **Si no existe `feature_list.json`**: muestra una advertencia: "No se encontro feature_list.json. El cambio se archivo pero no se vinculo al harness."

6. **Muestra el resumen**

   Muestra un resumen de archivado completado que incluya:
   - Nombre del cambio
   - Esquema que se uso
   - Ubicacion del archivo
   - Si los specs se sincronizaron (si aplica)
   - Nota sobre cualquier advertencia (artefactos/tareas incompletas)

**Salida Al Tener Exito**

```
## Archivado Completo

**Cambio:** <change-name>
**Esquema:** <schema-name>
**Archivado en:** la ruta de archivo derivada de `planningHome.changesDir`/YYYY-MM-DD-<name>/
**Specs:** OK Sincronizados con los specs principales (o "No hay delta specs" o "Sincronizacion omitida")

Todos los artefactos estan completos. Todas las tareas estan completas.

### Actualizacion del Harness
- feature_list.json: feature vinculada → **status: done**
- evidence registrada con resumen de verificacion
- progress.md actualizado con fecha de finalizacion
```

**Reglas de Seguridad**
- Siempre pide seleccion de cambio si no se proporciono uno
- Usa el grafo de artefactos (openspec status --json) para revisar finalizacion
- No bloquees el archivado por advertencias; solo informa y confirma
- Conserva `.openspec.yaml` al mover al archivo (se mueve junto con el directorio)
- Muestra un resumen claro de lo que paso
- Si se solicita sincronizacion, usa el enfoque de openspec-sync-specs (guiado por agente)
- Si existen delta specs, siempre ejecuta la evaluacion de sincronizacion y muestra el resumen combinado antes de preguntar
- **Harness:** Al archivar, busca el feature por specRef en feature_list.json; si no existe, solo advierte
- **Harness:** No sobrescribas evidence si el feature ya estaba done; respeta el estado existente
