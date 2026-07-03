# openspec-propose-es

Skill para proponer un cambio nuevo con OpenSpec y dejar listos los artefactos necesarios para empezar la implementacion.

Esta skill toma una descripcion de lo que el usuario quiere construir o corregir, crea un cambio con la CLI de `openspec`, consulta el estado del cambio, obtiene las instrucciones de cada artefacto y genera los archivos requeridos en el orden correcto de dependencias.

## Objetivo

Convertir una idea inicial en una propuesta completa de OpenSpec, con los documentos minimos necesarios para pasar a implementacion.

La salida esperada suele ser un cambio OpenSpec con:

- `proposal.md`: explica que se propone y por que.
- `design.md`: describe como se planea resolver el cambio.
- `tasks.md`: desglosa los pasos de implementacion.

Segun el esquema activo, `apply.requires` puede pedir tambien specs u otros artefactos adicionales. Cuando todos los artefactos requeridos estan completos, el cambio queda listo para ejecutarse con `/opsx:apply` o para pedirle al asistente que empiece a implementar.

## Casos de uso

Usa esta skill cuando el usuario quiera:

- Crear una propuesta nueva a partir de una descripcion breve.
- Formalizar una idea antes de implementarla.
- Generar en un solo flujo los documentos de propuesta, diseno y tareas.
- Preparar un cambio OpenSpec que despues sera aplicado por otra skill o comando.
- Trabajar en espanol mientras se siguen las convenciones de OpenSpec.

No esta pensada para implementar codigo directamente. Su trabajo termina cuando los artefactos de planificacion requeridos estan creados y el cambio queda listo para aplicar.

## Funcionamiento

El flujo principal es:

1. Recibir un nombre de cambio en `kebab-case` o una descripcion de lo que se quiere construir.
2. Si la entrada no es clara, preguntar al usuario que cambio quiere trabajar.
3. Derivar un nombre de cambio en `kebab-case` cuando el usuario solo entrega una descripcion.
4. Crear el cambio con:

   ```bash
   openspec new change "<name>"
   ```

5. Consultar el estado del cambio con:

   ```bash
   openspec status --change "<name>" --json
   ```

6. Leer del JSON la informacion necesaria para operar sin asumir rutas:

   - `applyRequires`
   - `artifacts`
   - `planningHome`
   - `changeRoot`
   - `artifactPaths`
   - `actionContext`

7. Generar artefactos en orden de dependencias.
8. Para cada artefacto listo, obtener sus instrucciones con:

   ```bash
   openspec instructions <artifact-id> --change "<name>" --json
   ```

9. Leer artefactos de dependencia ya completados antes de escribir el siguiente.
10. Escribir el archivo indicado por `resolvedOutputPath`, usando `template` como estructura y aplicando las restricciones de `context` y `rules`.
11. Volver a consultar el estado despues de cada artefacto.
12. Detenerse cuando todos los artefactos listados en `applyRequires` tengan estado `done`.
13. Mostrar el estado final con:

   ```bash
   openspec status --change "<name>"
   ```

## Entradas

La entrada puede ser cualquiera de estas dos formas:

- Un nombre de cambio en `kebab-case`, por ejemplo `add-user-auth`.
- Una descripcion natural, por ejemplo "agregar autenticacion de usuarios".

Si se entrega una descripcion, la skill deriva un nombre de cambio apropiado en `kebab-case`.

Si la solicitud es demasiado ambigua, la skill debe preguntar:

```text
En que cambio quieres trabajar? Describe lo que quieres construir o corregir.
```

La skill no debe continuar si no entiende que quiere construir o corregir el usuario.

## Salidas

Al terminar, la skill debe resumir:

- Nombre del cambio.
- Ubicacion del cambio.
- Artefactos creados y una descripcion breve de cada uno.
- Confirmacion de que los artefactos requeridos fueron creados.
- Siguiente paso recomendado: ejecutar `/opsx:apply` o pedir la implementacion.

El resultado operativo es una carpeta de cambio OpenSpec con los artefactos requeridos completos.

## Tareas que realiza

La skill automatiza estas tareas:

- Validar o pedir la descripcion del cambio.
- Crear el scaffold del cambio con `openspec new change`.
- Consultar el plan y dependencias con `openspec status --json`.
- Determinar que artefactos son necesarios antes de implementar.
- Obtener instrucciones especificas por artefacto.
- Leer dependencias completadas antes de generar artefactos derivados.
- Crear los archivos de artefacto usando la plantilla indicada por OpenSpec.
- Verificar que cada archivo exista despues de escribirlo.
- Reconsultar el estado hasta que los requisitos de aplicacion esten completos.
- Presentar un resumen final claro.

## Estructura de archivos

La carpeta de la skill contiene:

```text
skills/openspec-propose-es/
  SKILL.md
  README.md
```

`SKILL.md` contiene las instrucciones ejecutables para el asistente: metadatos, disparadores, pasos, reglas de seguridad y formato de salida.

`README.md` es esta documentacion de apoyo para entender que hace la skill, cuando usarla y que resultado produce.

La skill no incluye plantillas, scripts ni ejemplos propios dentro de su carpeta. Las plantillas e instrucciones de artefactos se obtienen dinamicamente desde la CLI de `openspec` mediante `openspec instructions`.

## Flujo recomendado

1. El usuario describe el cambio deseado.
2. La skill confirma o deriva el nombre del cambio.
3. La skill crea el cambio con OpenSpec.
4. La skill consulta el estado JSON para descubrir artefactos, rutas y dependencias.
5. La skill genera `proposal.md`, `design.md`, `tasks.md` u otros artefactos requeridos por el esquema activo.
6. La skill verifica que los artefactos necesarios esten completos.
7. El usuario revisa la propuesta.
8. El usuario ejecuta `/opsx:apply` o pide continuar con la implementacion.

## Reglas importantes

- Usar siempre la CLI de `openspec`; esta skill requiere que este disponible.
- No asumir rutas locales del repositorio. Usar `planningHome`, `changeRoot`, `artifactPaths`, `actionContext` y `resolvedOutputPath`.
- Respetar el orden de dependencias entre artefactos.
- Leer artefactos completados antes de crear otros que dependan de ellos.
- Usar `template` como estructura del archivo de salida.
- Aplicar `context` y `rules` como restricciones internas.
- No copiar `context`, `rules`, `<context>`, `<rules>` ni `<project_context>` dentro de los artefactos generados.
- Si ya existe un cambio con el mismo nombre, preguntar si se debe continuarlo o crear uno nuevo.
- Si falta informacion critica, preguntar al usuario; si no es critica, avanzar con decisiones razonables.

## Limitaciones y notas

- Requiere la CLI de `openspec` instalada y accesible en el entorno.
- Depende del esquema y configuracion OpenSpec del proyecto actual.
- No implementa cambios de codigo; solo prepara los artefactos de planificacion.
- Los artefactos exactos pueden variar si el esquema activo define otros requisitos en `apply.requires`.
- El contenido generado debe seguir las instrucciones devueltas por `openspec instructions`, no una plantilla fija incluida en esta carpeta.
- La skill esta orientada a un flujo conversacional en espanol, pero los nombres de cambio deben mantenerse en `kebab-case`.

## Resultado esperado

Despues de usar la skill, debe existir un cambio OpenSpec completo para planificacion, con los artefactos requeridos en estado `done` y listo para iniciar la fase de implementacion.

Mensaje final esperado:

```text
Todos los artefactos fueron creados. Listo para implementacion.
Ejecuta /opsx:apply o pideme implementar para empezar a trabajar en las tareas.
```
