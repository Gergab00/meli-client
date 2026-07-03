---
name: openspec-sync-specs-es
description: Sincroniza delta specs de un cambio hacia los specs principales. Usala cuando el usuario quiera actualizar los specs principales con cambios de un delta spec, sin archivar el cambio.
license: MIT
compatibility: Requiere la CLI de openspec.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.4.1"
---

Sincroniza delta specs de un cambio hacia los specs principales.

Esta es una operacion **guiada por agente**: leeras delta specs y editaras directamente los specs principales para aplicar los cambios. Esto permite una fusion inteligente (por ejemplo, agregar un escenario sin copiar todo el requisito).

**Entrada**: Opcionalmente especifica el nombre de un cambio. Si se omite, revisa si se puede inferir a partir del contexto de la conversacion. Si es vago o ambiguo, DEBES pedir que el usuario elija entre los cambios disponibles.

**Pasos**

1. **Si no se proporciono nombre de cambio, pide seleccion**

   Ejecuta `openspec list --json` para obtener los cambios disponibles. Usa la herramienta **AskUserQuestion** para que el usuario seleccione uno.

   Muestra cambios que tengan delta specs (dentro del directorio `specs/`).

   **IMPORTANTE**: NO adivines ni selecciones un cambio automaticamente. Siempre deja que el usuario elija.

2. **Resuelve el contexto del cambio**

   Ejecuta:
   ```bash
   openspec status --change "<name>" --json
   ```

   Si el estado reporta `actionContext.mode: "workspace-planning"`, explica que la sincronizacion de specs del workspace no esta soportada en este segmento y DETENTE. No recurras a rutas locales del repo ni edites repos vinculados.

3. **Encuentra delta specs**

   Usa `artifactPaths.specs.existingOutputPaths` del JSON de estado como la lista de archivos delta spec.

   Cada archivo delta spec contiene secciones como:
   - `## ADDED Requirements` - Requisitos nuevos que agregar
   - `## MODIFIED Requirements` - Cambios a requisitos existentes
   - `## REMOVED Requirements` - Requisitos que eliminar
   - `## RENAMED Requirements` - Requisitos que renombrar (formato FROM:/TO:)

   Si no encuentras delta specs, informa al usuario y detente.

4. **Para cada delta spec, aplica cambios a los specs principales**

   Para cada ruta de delta spec de capability local al repo devuelta por la CLI:

   a. **Lee el delta spec** para entender los cambios deseados

   b. **Lee el spec principal** en `openspec/specs/<capability>/spec.md` (puede que todavia no exista)

   c. **Aplica cambios inteligentemente**:

      **ADDED Requirements:**
      - Si el requisito no existe en el spec principal -> agregalo
      - Si el requisito ya existe -> actualizalo para que coincida (tratalo como MODIFIED implicito)

      **MODIFIED Requirements:**
      - Encuentra el requisito en el spec principal
      - Aplica los cambios; esto puede ser:
        - Agregar escenarios nuevos (no necesitas copiar los existentes)
        - Modificar escenarios existentes
        - Cambiar la descripcion del requisito
      - Conserva escenarios/contenido no mencionados en el delta

      **REMOVED Requirements:**
      - Elimina todo el bloque del requisito del spec principal

      **RENAMED Requirements:**
      - Encuentra el requisito FROM y renombralo a TO

   d. **Crea un nuevo spec principal** si la capability todavia no existe:
      - Crea `openspec/specs/<capability>/spec.md`
      - Agrega una seccion Purpose (puede ser breve, marcala como TBD)
      - Agrega una seccion Requirements con los requisitos ADDED

5. **Muestra el resumen**

   Despues de aplicar todos los cambios, resume:
   - Que capabilities fueron actualizadas
   - Que cambios se hicieron (requisitos agregados/modificados/eliminados/renombrados)

**Referencia de Formato de Delta Spec**

```markdown
## ADDED Requirements

### Requirement: New Feature
The system SHALL do something new.

#### Scenario: Basic case
- **WHEN** user does X
- **THEN** system does Y

## MODIFIED Requirements

### Requirement: Existing Feature
#### Scenario: New scenario to add
- **WHEN** user does A
- **THEN** system does B

## REMOVED Requirements

### Requirement: Deprecated Feature

## RENAMED Requirements

- FROM: `### Requirement: Old Name`
- TO: `### Requirement: New Name`
```

**Principio Clave: Fusion Inteligente**

A diferencia de una fusion programatica, puedes aplicar **actualizaciones parciales**:
- Para agregar un escenario, solo incluye ese escenario bajo MODIFIED; no copies los escenarios existentes
- El delta representa *intencion*, no un reemplazo completo
- Usa tu criterio para fusionar cambios con sensatez

**Salida Al Tener Exito**

```
## Specs Sincronizados: <change-name>

Specs principales actualizados:

**<capability-1>**:
- Requisito agregado: "New Feature"
- Requisito modificado: "Existing Feature" (se agrego 1 escenario)

**<capability-2>**:
- Se creo un nuevo archivo spec
- Requisito agregado: "Another Feature"

Los specs principales ya estan actualizados. El cambio sigue activo; archivalo cuando la implementacion este completa.
```

**Reglas de Seguridad**
- Lee tanto los delta specs como los specs principales antes de hacer cambios
- Conserva contenido existente no mencionado en el delta
- Si algo no esta claro, pide aclaracion
- Muestra que estas cambiando conforme avanzas
- La operacion debe ser idempotente: ejecutarla dos veces debe dar el mismo resultado
