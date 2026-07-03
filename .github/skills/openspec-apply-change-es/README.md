# openspec-apply-change-es

Skill en espanol para implementar tareas de un cambio de OpenSpec. Su objetivo es guiar al agente desde la seleccion del cambio hasta la ejecucion de tareas pendientes, usando la CLI de OpenSpec como fuente de verdad para estado, instrucciones, contexto y progreso.

## Objetivo

Ayudar a aplicar cambios OpenSpec de forma ordenada, incremental y segura. La skill evita asumir nombres de archivos o estructura fija: primero consulta OpenSpec, despues lee los archivos de contexto reportados por la CLI y solo entonces implementa las tareas pendientes.

## Casos de uso

- Empezar la implementacion de un cambio OpenSpec activo.
- Continuar un cambio que ya tiene tareas completadas parcialmente.
- Avanzar una o varias tareas pendientes de un cambio especifico.
- Revisar el progreso actual antes de modificar codigo.
- Detectar si el cambio esta bloqueado por artefactos faltantes.
- Pausar cuando una tarea sea ambigua o revele problemas de diseno.

## Funcionamiento general

La skill sigue un flujo centrado en la CLI de `openspec`:

1. Selecciona el cambio a implementar.
2. Consulta el estado del cambio con `openspec status --change "<name>" --json`.
3. Obtiene instrucciones dinamicas con `openspec instructions apply --change "<name>" --json`.
4. Lee todos los archivos listados en `contextFiles`.
5. Muestra esquema, progreso, tareas restantes e instruccion dinamica.
6. Implementa tareas pendientes una por una.
7. Marca cada tarea terminada inmediatamente despues de completarla.
8. Reporta si la implementacion termino o si quedo pausada por un bloqueo.

El cambio elegido siempre debe anunciarse con un mensaje como:

```text
Usando cambio: <name>
```

Tambien debe indicarse como sobrescribir esa seleccion, por ejemplo con `/opsx:apply <other>`.

## Entradas

La entrada principal es opcional:

- Nombre de cambio OpenSpec: si el usuario lo proporciona, se usa directamente.
- Contexto conversacional: si no hay nombre explicito, la skill puede inferirlo si el usuario ya menciono un cambio.
- Lista de cambios activos: si no se puede inferir y solo existe un cambio activo, puede seleccionarlo automaticamente.

Si hay varios cambios posibles o la instruccion es ambigua, la skill debe ejecutar:

```bash
openspec list --json
```

Despues debe pedir al usuario que elija uno.

## Salidas esperadas

Durante la implementacion, la salida debe informar el cambio, el esquema y la tarea actual:

```text
## Implementando: <change-name> (esquema: <schema-name>)

Trabajando en tarea 3/7: <descripcion de la tarea>
[...implementacion en curso...]
OK Tarea completa
```

Al completar todas las tareas, debe resumir el resultado:

```text
## Implementacion Completa

**Cambio:** <change-name>
**Esquema:** <schema-name>
**Progreso:** 7/7 tareas completas OK

### Completadas En Esta Sesion
- [x] Tarea 1
- [x] Tarea 2

Todas las tareas estan completas. Este cambio esta listo para archivarse.
```

Si se pausa por un problema, debe explicar claramente la razon y proponer opciones:

```text
## Implementacion Pausada

**Cambio:** <change-name>
**Esquema:** <schema-name>
**Progreso:** 4/7 tareas completas

### Problema Encontrado
<descripcion del problema>

**Opciones:**
1. <opcion 1>
2. <opcion 2>
3. Otro enfoque
```

## Tareas que realiza

- Identifica el cambio OpenSpec correcto.
- Consulta el estado estructurado del cambio.
- Interpreta el esquema activo, por ejemplo `spec-driven`.
- Respeta `planningHome`, `changeRoot` y `actionContext`.
- Obtiene instrucciones de aplicacion generadas dinamicamente.
- Lee los archivos concretos indicados por `contextFiles`.
- Presenta el progreso como `N/M tareas completas`.
- Implementa tareas pendientes con cambios minimos y enfocados.
- Actualiza las casillas de tareas de `- [ ]` a `- [x]`.
- Pausa ante ambiguedad, bloqueo, error o problema de diseno.
- Sugiere archivar cuando todas las tareas estan completas.

## Flujo recomendado

1. Invocar la skill con un nombre de cambio cuando sea posible.
2. Confirmar el cambio seleccionado.
3. Revisar el JSON de `openspec status` para entender esquema y restricciones.
4. Revisar el JSON de `openspec instructions apply` para obtener contexto y tareas.
5. Leer todos los archivos listados en `contextFiles`.
6. Mostrar el estado actual antes de editar.
7. Implementar una tarea pendiente.
8. Verificar el cambio segun corresponda al repositorio.
9. Marcar la tarea como completada.
10. Repetir hasta terminar o encontrar un bloqueo.
11. Reportar tareas completadas y progreso final.

## Estados manejados

La respuesta de `openspec instructions apply` puede indicar estados especiales:

- `blocked`: faltan artefactos. La skill debe mostrar el mensaje recibido y sugerir usar `openspec-continue-change`.
- `all_done`: no quedan tareas pendientes. La skill debe felicitar e indicar que el cambio puede archivarse.
- Cualquier otro estado: la skill puede continuar con la implementacion si hay tareas claras y contexto suficiente.

## Proteccion del workspace

Si `openspec status` reporta:

- `actionContext.mode: "workspace-planning"`
- `allowedEditRoots` vacio

La aplicacion completa del workspace no esta soportada en ese segmento. La skill debe tratar repositorios y carpetas vinculadas como solo lectura, pedir al usuario seleccionar un area afectada mediante un flujo explicito de implementacion y detenerse antes de editar archivos.

## Estructura de archivos

```text
skills/openspec-apply-change-es/
|-- SKILL.md
`-- README.md
```

- `SKILL.md`: definicion ejecutable de la skill, con metadatos, reglas, pasos, comandos y formatos de salida.
- `README.md`: documentacion humana de la skill, su alcance, flujo, entradas, salidas y limitaciones.

Actualmente no hay scripts, plantillas ni ejemplos adicionales dentro de esta carpeta. La skill depende de la CLI de OpenSpec y de los archivos de contexto que cada cambio reporte dinamicamente.

## Dependencias

- CLI de `openspec` instalada y disponible en el entorno.
- Un workspace con cambios OpenSpec activos o archivables.
- Artefactos del cambio suficientes para que `openspec instructions apply` pueda devolver instrucciones y `contextFiles`.

## Limitaciones y notas

- No debe asumir nombres especificos de archivos como `proposal.md`, `tasks.md` o `design.md`; debe usar siempre `contextFiles`.
- No debe implementar tareas ambiguas sin pedir aclaracion.
- No debe continuar si faltan artefactos necesarios.
- No debe ignorar restricciones de `actionContext`.
- No debe hacer cambios amplios o no relacionados con la tarea actual.
- Debe actualizar la casilla de cada tarea justo despues de completarla.
- Si la implementacion revela un problema de diseno, debe pausar y sugerir actualizar los artefactos del cambio.
- Puede ejecutarse en cualquier momento del ciclo del cambio: al inicio, durante una implementacion parcial o despues de otras acciones de OpenSpec.

## Resultado esperado de usar la skill

Al usarla correctamente, el usuario obtiene una aplicacion progresiva del cambio OpenSpec: tareas completadas, codigo actualizado de forma acotada, progreso reflejado en el archivo de tareas y un reporte final claro. Si el cambio no puede avanzar, el usuario recibe una explicacion concreta del bloqueo y opciones para continuar.
