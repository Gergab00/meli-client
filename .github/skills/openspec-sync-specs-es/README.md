# openspec-sync-specs-es

`openspec-sync-specs-es` es una skill en espanol para sincronizar los delta specs de un cambio de OpenSpec hacia los specs principales del proyecto, sin archivar el cambio. Su proposito es guiar a un agente para leer la intencion del delta spec y aplicar una fusion inteligente en `openspec/specs/<capability>/spec.md`.

## Objetivo

La skill ayuda a mantener actualizados los specs principales cuando un cambio ya contiene delta specs dentro de `specs/`, pero todavia debe permanecer activo. En lugar de copiar bloques completos de forma mecanica, el agente interpreta los cambios y los integra conservando el contenido existente que no fue mencionado por el delta.

## Casos de Uso

- Actualizar specs principales con requisitos agregados por un cambio activo.
- Incorporar nuevos escenarios a requisitos existentes sin duplicar escenarios previos.
- Modificar la descripcion o escenarios de un requisito existente.
- Eliminar requisitos marcados como obsoletos en un delta spec.
- Renombrar requisitos usando instrucciones `FROM` y `TO`.
- Crear el spec principal de una capability cuando aun no existe.

## Funcionamiento General

La operacion es guiada por agente. La skill no ejecuta una sincronizacion automatica completa por si sola; define el procedimiento que debe seguirse con la CLI de `openspec` y con edicion directa de archivos.

El flujo central es:

1. Resolver que cambio se debe sincronizar.
2. Consultar el estado del cambio con `openspec status`.
3. Obtener desde la salida JSON las rutas de delta specs.
4. Leer cada delta spec y su spec principal correspondiente.
5. Aplicar los cambios de forma inteligente.
6. Reportar que capabilities y requisitos fueron actualizados.

## Entradas

La entrada principal es opcional:

- Nombre del cambio de OpenSpec que contiene los delta specs.

Si el usuario no proporciona un nombre de cambio y no puede inferirse de forma clara desde el contexto, la skill indica que se debe ejecutar:

```bash
openspec list --json
```

Con esa lista, el agente debe pedir al usuario que seleccione un cambio disponible que tenga delta specs dentro de `specs/`. La skill recalca que no se debe adivinar ni seleccionar automaticamente un cambio ambiguo.

## Salidas Esperadas

Cuando la operacion termina correctamente, los specs principales quedan actualizados y el cambio sigue activo. La salida esperada es un resumen como:

```markdown
## Specs Sincronizados: <change-name>

Specs principales actualizados:

**<capability>**:
- Requisito agregado: "New Feature"
- Requisito modificado: "Existing Feature" (se agrego 1 escenario)

Los specs principales ya estan actualizados. El cambio sigue activo; archivalo cuando la implementacion este completa.
```

Si no hay delta specs, si el cambio es ambiguo, o si el modo reportado no esta soportado, la operacion debe detenerse con una explicacion clara.

## Tareas que Realiza

La skill guia al agente para realizar estas tareas:

- Listar cambios disponibles cuando no se especifica un cambio.
- Filtrar cambios que tengan delta specs.
- Consultar el contexto del cambio con:

```bash
openspec status --change "<name>" --json
```

- Detectar si el cambio esta en `workspace-planning` y detenerse, ya que ese modo no esta soportado por esta skill.
- Usar `artifactPaths.specs.existingOutputPaths` como fuente de verdad para ubicar delta specs.
- Leer delta specs y specs principales antes de editar.
- Crear specs principales nuevos cuando una capability todavia no existe.
- Aplicar cambios `ADDED`, `MODIFIED`, `REMOVED` y `RENAMED`.
- Resumir los resultados por capability y por requisito.

## Tipos de Cambios Soportados

### ADDED Requirements

Agrega requisitos nuevos al spec principal. Si el requisito ya existe, la skill indica tratarlo como una modificacion implicita y actualizarlo para que coincida con la intencion del delta.

### MODIFIED Requirements

Actualiza requisitos existentes. Puede agregar escenarios nuevos, modificar escenarios existentes o ajustar la descripcion del requisito. El contenido existente que no aparezca en el delta debe conservarse.

### REMOVED Requirements

Elimina del spec principal el bloque completo del requisito indicado.

### RENAMED Requirements

Renombra un requisito existente usando el formato:

```markdown
- FROM: `### Requirement: Old Name`
- TO: `### Requirement: New Name`
```

## Flujo Recomendado

1. Confirmar o seleccionar el cambio a sincronizar.
2. Ejecutar `openspec status --change "<name>" --json`.
3. Revisar si `actionContext.mode` es `workspace-planning`.
4. Tomar los delta specs desde `artifactPaths.specs.existingOutputPaths`.
5. Para cada delta spec:
   - Leer el delta.
   - Identificar la capability correspondiente.
   - Leer `openspec/specs/<capability>/spec.md`, si existe.
   - Fusionar los cambios segun las secciones del delta.
   - Crear el spec principal si no existe.
6. Revisar que no haya duplicados ni perdida de contenido no mencionado.
7. Entregar un resumen de capabilities y requisitos afectados.

## Estructura de Archivos de la Skill

```text
skills/openspec-sync-specs-es/
|-- SKILL.md
`-- README.md
```

- `SKILL.md`: definicion operativa de la skill, metadata y pasos que debe seguir el agente.
- `README.md`: documentacion explicativa de la skill, sus usos, entradas, salidas y flujo recomendado.

No hay templates, scripts ni ejemplos adicionales dentro de esta carpeta al momento de generar este README.

## Estructura de Archivos que la Skill Espera en un Proyecto OpenSpec

La skill trabaja contra una estructura de OpenSpec similar a:

```text
openspec/
|-- specs/
|   `-- <capability>/
|       `-- spec.md
`-- changes/
    `-- <change-name>/
        `-- specs/
            `-- <capability>/
                `-- spec.md
```

Las rutas exactas de delta specs no deben adivinarse: se deben tomar desde `artifactPaths.specs.existingOutputPaths` en la salida JSON de `openspec status`.

## Resultado al Crear un Spec Nuevo

Si una capability todavia no tiene spec principal, la skill indica crear:

```text
openspec/specs/<capability>/spec.md
```

El archivo debe incluir:

- Una seccion `Purpose`, que puede ser breve y marcada como `TBD`.
- Una seccion `Requirements`.
- Los requisitos incluidos en `ADDED Requirements`.

## Reglas de Seguridad

- Leer siempre el delta spec y el spec principal antes de editar.
- No eliminar contenido existente que no este mencionado por el delta.
- Pedir aclaracion si el cambio, capability o requisito es ambiguo.
- Informar que se esta cambiando conforme avanza la operacion.
- Mantener la operacion idempotente: ejecutarla dos veces debe producir el mismo resultado final.
- No archivar el cambio; la skill solo sincroniza specs principales.
- No usar rutas locales alternativas si el estado indica `workspace-planning`; en ese caso la operacion no esta soportada y debe detenerse.

## Limitaciones y Notas

- Requiere la CLI de `openspec`.
- No soporta sincronizacion de specs en modo `workspace-planning`.
- No reemplaza el criterio del agente: la fusion debe interpretar la intencion del delta.
- No realiza archivado del cambio.
- No define scripts automaticos ni plantillas propias; todo el comportamiento esta descrito en `SKILL.md`.
- La calidad del resultado depende de que los delta specs esten bien formados y de que el agente preserve cuidadosamente el contenido existente.
