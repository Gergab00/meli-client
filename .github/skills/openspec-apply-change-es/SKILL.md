---
name: openspec-apply-change-es
description: Implementa tareas de un cambio de OpenSpec. Usala cuando el usuario quiera empezar la implementacion, continuarla o avanzar por las tareas.
license: MIT
compatibility: Requiere la CLI de openspec.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.4.1"
---


**Integracion con Harness:** Ejecuta init.sh/init.ps1 antes de empezar, verifica cada tarea contra el harness, y al completar deja el feature en estado `in-review` para revision del usuario.

Implementa tareas de un cambio de OpenSpec.

**Entrada**: Opcionalmente especifica el nombre de un cambio. Si se omite, revisa si se puede inferir a partir del contexto de la conversacion. Si es vago o ambiguo, DEBES pedir que el usuario elija entre los cambios disponibles.

**Pasos**

1. **Selecciona el cambio**

   Si se proporciona un nombre, usalo. De lo contrario:
   - Infierelo del contexto de la conversacion si el usuario menciono un cambio
   - Seleccionalo automaticamente si solo existe un cambio activo
   - Si es ambiguo, ejecuta `openspec list --json` para obtener los cambios disponibles y usa la herramienta **AskUserQuestion** para que el usuario seleccione uno

   Anuncia siempre: "Usando cambio: <name>" y como sobrescribirlo (por ejemplo, `/opsx:apply <other>`).

2. **Revisa el estado para entender el esquema**
   ```bash
   openspec status --change "<name>" --json
   ```
   Analiza el JSON para entender:
   - `schemaName`: El flujo de trabajo que se esta usando (por ejemplo, "spec-driven")
   - `planningHome`, `changeRoot` y `actionContext`: alcance de planeacion y restricciones de edicion
   - Que artefacto contiene las tareas (normalmente "tasks" para spec-driven; revisa el estado para otros esquemas)

3. **Obtiene las instrucciones de aplicacion**

   ```bash
   openspec instructions apply --change "<name>" --json
   ```

   Esto devuelve:
   - `contextFiles`: ID de artefacto -> arreglo de rutas concretas de archivos (varia segun el esquema; podria ser proposal/specs/design/tasks o spec/tests/implementation/docs)
   - Progreso (total, completadas, restantes)
   - Lista de tareas con estado
   - Instruccion dinamica basada en el estado actual

   **Manejo de estados:**
   - Si `state: "blocked"` (faltan artefactos): muestra el mensaje y sugiere usar openspec-continue-change
   - Si `state: "all_done"`: felicita y sugiere archivar
   - En cualquier otro caso: procede con la implementacion

   **Proteccion del workspace:** Si el JSON de estado reporta `actionContext.mode: "workspace-planning"` y `allowedEditRoots` esta vacio, explica que la aplicacion completa del workspace no esta soportada en este segmento. Trata los repos y carpetas vinculados como contexto de solo lectura, pide al usuario seleccionar un area afectada mediante un flujo de implementacion explicito, y DETENTE antes de editar archivos.
3b. **Verifica el entorno del Harness (solo al inicio)**

   Ejecuta esta verificacion UNA SOLA VEZ al comenzar la implementacion del spec. NO entre tareas individuales.

   a. **Ejecuta `./init.sh` (Linux/Mac) o `./init.ps1` (Windows)** para instalar dependencias, ejecutar tests, lint y build.

   b. **Si la verificacion falla**: pausa la implementacion y muestra el error al usuario. Sugiere reparar el entorno antes de continuar. Reporta: "El entorno no esta sano. Repara los errores antes de continuar con la implementacion."

   c. **Si la verificacion pasa**: continua con la implementacion normalmente.

   d. **Si no existe `init.sh` ni `init.ps1`**: continua con una advertencia: "No se encontro script de verificacion del harness. Se recomienda crear init.sh/init.ps1 para validar el entorno."
4. **Lee los archivos de contexto**

   Lee cada ruta de archivo listada en `contextFiles` desde la salida de las instrucciones de aplicacion.
   Los archivos dependen del esquema que se este usando:
   - **spec-driven**: proposal, specs, design, tasks
   - Otros esquemas: sigue los contextFiles de la salida de la CLI

5. **Muestra el progreso actual**

   Muestra:
   - Esquema que se esta usando
   - Progreso: "N/M tareas completas"
   - Resumen de tareas restantes
   - Instruccion dinamica de la CLI

6. **Implementa las tareas (ciclo hasta terminar o quedar bloqueado)**

   Para cada tarea pendiente:
   - Muestra en que tarea se esta trabajando
   - **Ejecuta lint y formatter sobre los archivos involucrados** antes de iniciar la tarea para asegurar codigo limpio
   - Haz los cambios de codigo requeridos
   - **Ejecuta solo los tests correspondientes a esta tarea** (no la suite completa). Usa el comando test documentado en la tarea.
     - Si la tarea especifica archivos test, ejecuta esos archivos directamente
     - Si no los especifica, busca por convencion (`.test.` o `.spec.` relativo al archivo cambiado)
     - Si no existe test para la tarea, la tarea debe crearlo (viene de propose)
   - **Ejecuta lint y formatter nuevamente** sobre los archivos modificados despues de pasar los tests
   - **Si existe `.github/skills/sonarqube-es/`**, carga la skill SonarQube y sigue sus instrucciones para analizar los archivos modificados. Pausa si el quality gate es ERROR.
   - Manten los cambios minimos y enfocados
   - Marca la tarea como completa en el archivo de tareas: `- [ ]` -> `- [x]`
   - Continua con la siguiente tarea

   **Pausa si:**
   - La tarea no es clara -> pide aclaracion
   - La implementacion revela un problema de diseno -> sugiere actualizar los artefactos
   - Encuentras un error o bloqueo -> reportalo y espera indicaciones
   - El usuario interrumpe
   - Los tests de la tarea fallan -> reporta el error y pausa; no continues hasta que se resuelva
   - El lint o formatter falla -> corrige y reintenta antes de marcar la tarea como completa

7. **Al completar o pausar, muestra el estado**

   - **Al completar el spec completo:** ejecuta `./init.sh` o `./init.ps1` una ultima vez para verificar que todo el proyecto sigue sano. Si falla, corrige antes de mostrar el estado final.
   - Muestra:
     - Tareas completadas en esta sesion
     - Progreso general: "N/M tareas completas"
     - Si todo esta listo: sugiere archivar
     - Si se pauso: explica por que y espera indicaciones
     - **Integracion con Harness:** Antes de mostrar el estado final, actualiza los artefactos del harness:
     - `feature_list.json`: localiza el feature con `specRef` que apunte a este cambio. Cambia `status` a `"in-review"` y agrega `evidence`: "Implementacion completada. Pendiente revision del usuario. Verificacion: [resumen de init.sh/tests]"
     - `progress.md`: agrega seccion "En revision por usuario" con el estado actual, tareas completadas y enlace al cambio OpenSpec.
     - Si no existe `feature_list.json`, muestra advertencia: "No se pudo actualizar el harness. feature_list.json no encontrado."

**Salida Durante la Implementacion**

```
## Implementando: <change-name> (esquema: <schema-name>)

Trabajando en tarea 3/7: <descripcion de la tarea>
[...implementacion en curso...]
OK Tarea completa

Trabajando en tarea 4/7: <descripcion de la tarea>
[...implementacion en curso...]
OK Tarea completa
```

**Salida Al Completar**

```
## Implementacion Completa

**Cambio:** <change-name>
**Esquema:** <schema-name>
**Progreso:** 7/7 tareas completas OK

### Completadas En Esta Sesion
- [x] Tarea 1
- [x] Tarea 2
...

Todas las tareas estan completas. Feature en estado **in-review**. El usuario debe revisar el trabajo. Si aprueba, ejecuta `/opsx:archive`. Si solicita cambios, ejecuta `/opsx:apply` de nuevo o actualiza los artefactos con la skill correspondiente.
```

**Salida Al Pausar (Problema Encontrado)**

```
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

Que te gustaria hacer?
```

**Reglas de Seguridad**
- Sigue avanzando por las tareas hasta terminar o quedar bloqueado
- Siempre lee los archivos de contexto antes de empezar (desde la salida de instrucciones de aplicacion)
- Si una tarea es ambigua, pausa y pregunta antes de implementar
- Si la implementacion revela problemas, pausa y sugiere actualizar los artefactos
- Manten los cambios de codigo minimos y acotados a cada tarea
- Actualiza la casilla de la tarea inmediatamente despues de completar cada tarea
- Pausa ante errores, bloqueos o requisitos poco claros; no adivines
- Usa `contextFiles` de la salida de la CLI; no asumas nombres especificos de archivos
- **Harness:** Ejecuta init.sh/init.ps1 al inicio y al final del spec; NO entre tareas individuales
- **Harness:** Si init.sh falla, pausa y reporta al usuario; no continues con la implementacion
- **Harness:** Actualiza feature_list.json y progress.md al completar todas las tareas
- **Tests:** Ejecuta SOLO los tests de la tarea actual, no la suite completa. Usa el comando documentado en la tarea.
- **Lint/Formatter:** Ejecuta lint y formatter entre cada tarea (antes y despues de hacer cambios)
- **SonarQube:** Si existe `.github/skills/sonarqube-es/`, carga esa skill para analizar calidad. Pausa si el quality gate es ERROR.

**Integracion de Flujo Flexible**

Esta skill soporta el modelo de "acciones sobre un cambio":

- **Puede invocarse en cualquier momento**: Antes de que todos los artefactos esten listos (si existen tareas), despues de una implementacion parcial, o intercalada con otras acciones
- **Permite actualizar artefactos**: Si la implementacion revela problemas de diseno, sugiere actualizar los artefactos; no esta bloqueada por fases, trabaja de forma fluida

**Ejecucion de Tests Especificos**

Cada tarea debe documentar su propio comando de test. Si la tarea no lo especifica, usa estas convenciones:

```bash
# Node.js - archivo test especifico
npx jest --no-coverage path/to/file.test.js
npx mocha path/to/file.spec.js
npm test -- --grep "nombre de la tarea"

# Python - archivo test especifico
python -m pytest path/to/test_file.py -v

# Go - paquete especifico
cd path/to/package && go test -v ./...

# PHP - archivo test especifico
vendor/bin/phpunit path/to/TestFile.php
vendor/bin/phpunit --filter="testMethodName"

# Java Maven - clase test especifica
mvn test -Dtest="TestClassName" -Dsurefire.failIfNoSpecifiedTests=false

# Java Gradle - clase test especifica
./gradlew test --tests "*TestClassName*"

# Cualquier proyecto - usando init.sh con filtro
./init.sh feat-002        # tests que coincidan con feat-002
./init.ps1 -FeatId feat-002
SPEC_ID=my-change ./init.sh
```

**Importante:** Siempre ejecuta tests especificos de la tarea, no `npm test` o la suite completa. La suite completa solo se ejecuta via `init.sh` al inicio y al final del spec.
