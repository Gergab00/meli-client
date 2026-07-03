# openspec-archive-change-es

Skill para finalizar y archivar un cambio completado dentro del flujo experimental de OpenSpec.

Su objetivo es cerrar el ciclo de vida de un cambio: confirmar que el cambio correcto esta seleccionado, revisar el estado de sus artefactos y tareas, evaluar si sus delta specs necesitan sincronizarse con los specs principales y mover el directorio del cambio a `archive/` con una ruta fechada.

## Funcionamiento

La skill actua como un flujo guiado de archivado. Primero identifica el cambio a archivar, despues consulta el estado formal del cambio con la CLI de OpenSpec, revisa senales de completitud y finalmente mueve el directorio del cambio a un archivo historico.

El archivado usa la fecha actual del entorno de ejecucion para construir el destino:

```text
<planningHome.changesDir>/archive/YYYY-MM-DD-<change-name>/
```

El directorio completo del cambio se mueve al archivo, por lo que tambien se conserva su `.openspec.yaml` y cualquier artefacto interno del cambio.

## Casos De Uso

- Archivar un cambio despues de completar su implementacion.
- Cerrar un cambio cuyo trabajo ya fue aplicado y verificado.
- Revisar si quedan artefactos o tareas incompletas antes de archivar.
- Decidir si sincronizar delta specs con los specs principales antes de cerrar el cambio.
- Mantener un historial organizado de cambios terminados bajo `archive/`.

## Objetivos

- Evitar archivar el cambio equivocado.
- Usar `openspec status --json` como fuente principal de verdad para rutas, esquema, artefactos y contexto.
- Advertir sobre artefactos o tareas incompletas sin bloquear automaticamente el archivado.
- Evaluar delta specs antes de archivar, para que el usuario pueda sincronizar cuando corresponda.
- Producir un resumen claro del resultado final.

## Entradas

La entrada principal es opcional:

```text
<change-name>
```

Si el usuario proporciona un nombre de cambio, la skill lo usa para consultar su estado.

Si no se proporciona un nombre, la skill debe listar los cambios activos con:

```bash
openspec list --json
```

Luego debe pedir al usuario que seleccione uno. Si el contexto es ambiguo, no debe adivinar ni seleccionar automaticamente.

## Tareas Que Realiza

1. Lista y selecciona el cambio activo cuando no hay nombre explicito.
2. Ejecuta `openspec status --change "<name>" --json`.
3. Interpreta el JSON de estado para obtener:
   - `schemaName`
   - `planningHome`
   - `changeRoot`
   - `artifactPaths`
   - `actionContext`
   - `artifacts`
4. Detiene el flujo si el modo es `workspace-planning`, porque el archivado de workspace no esta soportado por esta skill.
5. Revisa artefactos incompletos y pide confirmacion si encuentra alguno.
6. Lee el archivo de tareas, normalmente `tasks.md`, si existe.
7. Cuenta tareas incompletas `- [ ]` y completas `- [x]`.
8. Pide confirmacion si quedan tareas incompletas.
9. Evalua delta specs usando `artifactPaths.specs.existingOutputPaths`.
10. Resume los cambios que se aplicarian a specs principales.
11. Ofrece sincronizar specs cuando hay delta specs.
12. Crea el directorio `archive` si hace falta.
13. Mueve `changeRoot` al archivo fechado.
14. Reporta el resultado del archivado.

## Flujo Recomendado

1. Asegurate de que la implementacion del cambio ya termino.
2. Ejecuta la skill indicando el cambio:

   ```text
   Archiva el cambio <change-name>
   ```

3. Si no recuerdas el nombre, pide archivar sin indicar nombre y selecciona el cambio de la lista.
4. Revisa las advertencias de artefactos o tareas incompletas.
5. Si existen delta specs, revisa el resumen de sincronizacion.
6. Sincroniza specs cuando el delta representa cambios que deben quedar en los specs principales.
7. Confirma el archivado.
8. Revisa el resumen final y la ruta del archivo.

## Sincronizacion De Specs

Cuando el cambio contiene delta specs, la skill debe comparar cada delta spec contra su spec principal correspondiente:

```text
openspec/specs/<capability>/spec.md
```

La evaluacion identifica altas, modificaciones, eliminaciones y renombres. Antes de preguntar al usuario, la skill debe mostrar un resumen combinado de lo que se aplicaria.

Si el usuario decide sincronizar, el flujo delega esa parte a `openspec-sync-specs-es`, que aplica una fusion inteligente sobre los specs principales. Despues de sincronizar, la skill continua con el archivado.

## Salidas Esperadas

Al completar el archivado, la skill debe mostrar un resumen similar a:

```markdown
## Archivado Completo

**Cambio:** <change-name>
**Esquema:** <schema-name>
**Archivado en:** <planningHome.changesDir>/archive/YYYY-MM-DD-<change-name>/
**Specs:** OK Sincronizados con los specs principales

Todos los artefactos estan completos. Todas las tareas estan completas.
```

El estado de `Specs` puede variar segun el caso:

- `OK Sincronizados con los specs principales`
- `No hay delta specs`
- `Sincronizacion omitida`

Si hubo advertencias por artefactos o tareas incompletas, el resumen debe mencionarlas.

## Estructura De Archivos

La carpeta de la skill contiene:

```text
skills/openspec-archive-change-es/
|-- SKILL.md
`-- README.md
```

`SKILL.md` define el contrato operativo de la skill: descripcion, compatibilidad, entrada, pasos, salida esperada y reglas de seguridad.

`README.md` documenta el comportamiento para personas que quieran entender, usar o mantener la skill.

Actualmente esta skill no incluye scripts, templates, referencias ni ejemplos adicionales dentro de su propia carpeta.

## Requisitos

- Tener disponible la CLI de OpenSpec.
- Ejecutar la skill en un contexto donde `openspec list --json` y `openspec status --change "<name>" --json` puedan resolver los cambios.
- Contar con permisos para crear el directorio `archive` y mover el directorio del cambio.
- Usar `openspec-sync-specs-es` si se elige sincronizar delta specs antes del archivado.

## Limitaciones Y Notas

- No soporta archivado cuando `actionContext.mode` es `workspace-planning`.
- No debe mover cambios de workspace a archivos locales del repo.
- No debe editar repos vinculados como parte del archivado de workspace.
- No bloquea automaticamente por artefactos o tareas incompletas; informa y pide confirmacion.
- Si el destino fechado ya existe, debe fallar y sugerir renombrar el archivo existente o revisar la fecha actual del entorno antes de intentar de nuevo.
- Si no hay archivo de tareas, continua sin advertencia de tareas.
- Si no hay delta specs, continua sin preguntar por sincronizacion.
- Si hay delta specs, siempre debe evaluarlos y mostrar resumen antes de decidir.
- La seleccion del cambio debe ser explicita cuando el nombre no fue proporcionado o es ambiguo.

## Resultado Final

El resultado esperado es que el cambio deje de estar en la lista activa de cambios y quede archivado bajo `archive/YYYY-MM-DD-<change-name>/`, con un resumen que indique que ocurrio, donde quedo archivado y que paso con los specs.
