---
name: openspec-propose-es
description: Propone un cambio nuevo con todos los artefactos generados en un solo paso. Usala cuando el usuario quiera describir rapidamente lo que quiere construir y obtener una propuesta completa con diseno, specs y tareas listas para implementacion.
license: MIT
compatibility: Requiere la CLI de openspec.
metadata:
  author: openspec
  version: "1.0"
  generatedBy: "1.4.1"
---

**Integracion con Harness:** Tambien actualiza `feature_list.json` y `progress.md` para vincular el cambio OpenSpec con una funcionalidad del harness.

Propone un cambio nuevo: crea el cambio y genera todos los artefactos en un solo paso.

Creare un cambio con artefactos:
- proposal.md (que y por que)
- design.md (como)
- tasks.md (pasos de implementacion)

Cuando este listo para implementar, ejecuta /opsx:apply

---

**Entrada**: La solicitud del usuario debe incluir un nombre de cambio (kebab-case) O una descripcion de lo que quiere construir. Opcionalmente puede venir un `Output de Exploracion` estructurado desde la skill `/opsx:explore`.

**Entrada desde Explore (estructurada):**
Si el agente invoca propose despues de explore, debe pasar el bloque `## Output de Exploracion` que contiene:
- **Resumen**: descripcion concisa de la direccion propuesta
- **Hallazgos Clave**: lista de descubrimientos de la exploracion
- **Recomendacion para Propuesta**: nombre en kebab-case y descripcion breve
- **Fuentes del Andamio IA Consultadas**: que KB se uso

Usa esta informacion para poblar los artefactos (proposal, design, tasks) en lugar de empezar desde cero.

**Pasos**

1. **Si no se proporciono entrada clara, pregunta que quiere construir**

   Usa la herramienta **AskUserQuestion** (abierta, sin opciones predefinidas) para preguntar:
   > "En que cambio quieres trabajar? Describe lo que quieres construir o corregir."

   A partir de su descripcion, deriva un nombre en kebab-case (por ejemplo, "agregar autenticacion de usuarios" -> `add-user-auth`).

   **IMPORTANTE**: NO continues sin entender que quiere construir el usuario.

2. **Crea el directorio del cambio**
   ```bash
   openspec new change "<name>"
   ```
   Esto crea un cambio con scaffold en el planning home resuelto por la CLI, con `.openspec.yaml`.

3. **Obtiene el orden de construccion de artefactos**
   ```bash
   openspec status --change "<name>" --json
   ```
   Analiza el JSON para obtener:
   - `applyRequires`: arreglo de IDs de artefactos necesarios antes de implementar (por ejemplo, `["tasks"]`)
   - `artifacts`: lista de todos los artefactos con su estado y dependencias
   - `planningHome`, `changeRoot`, `artifactPaths` y `actionContext`: contexto de rutas y alcance. Usa esto en vez de asumir rutas locales del repo.

4. **Crea artefactos en secuencia hasta que este listo para aplicar**

   Usa la herramienta **TodoWrite** para rastrear el progreso por los artefactos.

   Recorre los artefactos en orden de dependencia (primero los artefactos sin dependencias pendientes):

   a. **Para cada artefacto que este `ready` (dependencias satisfechas)**:
      - Obtiene instrucciones:
        ```bash
        openspec instructions <artifact-id> --change "<name>" --json
        ```
      - El JSON de instrucciones incluye:
        - `context`: Contexto del proyecto (restricciones para ti; NO lo incluyas en la salida)
        - `rules`: Reglas especificas del artefacto (restricciones para ti; NO las incluyas en la salida)
        - `template`: La estructura que debes usar para tu archivo de salida
        - `instruction`: Guia especifica del esquema para este tipo de artefacto
        - `resolvedOutputPath`: Ruta resuelta o patron donde escribir el artefacto
        - `dependencies`: Artefactos completados que debes leer como contexto
      - Lee cualquier archivo de dependencia completada para tener contexto
      - Crea el archivo de artefacto usando `template` como estructura y escribelo en `resolvedOutputPath`
      - Aplica `context` y `rules` como restricciones, pero NO los copies al archivo
      - **Para el artefacto `tasks`**: cada tarea debe incluir:
        - Los archivos test relevantes que verifican esa tarea (rutas exactas)
        - El comando de ejecucion de esos tests especificos, no la suite completa
        - Si los tests aun no existen, indica que deben crearse como parte de la tarea
      - Muestra progreso breve: "Created <artifact-id>"

   b. **Continua hasta que todos los artefactos de `applyRequires` esten completos**
      - Despues de crear cada artefacto, vuelve a ejecutar `openspec status --change "<name>" --json`
      - Revisa si cada ID de artefacto en `applyRequires` tiene `status: "done"` en el arreglo de artefactos
      - Detente cuando todos los artefactos de `applyRequires` esten hechos

   c. **Si un artefacto requiere entrada del usuario** (contexto poco claro):
      - Usa la herramienta **AskUserQuestion** para aclarar
      - Luego continua con la creacion

4b. **Actualiza los artefactos del Harness**

   Despues de crear todos los artefactos OpenSpec, actualiza el harness si existe `feature_list.json`:

   a. **Lee `feature_list.json`** para encontrar el proximo ID disponible (feat-001, feat-002, etc.)

   b. **Agrega una nueva funcionalidad** con:
      - `id`: proximo ID disponible
      - `name`: nombre corto derivado del cambio
      - `description`: descripcion breve del cambio (usa el Resumen de Explore si existe)
      - `status`: `"in-progress"`
      - `tags`: derivados del contexto (al menos `["feature"]`)
      - `dependencies`: basado en features existentes (si feat-001 es setup, depende de el)
      - `specRef`: `".openspec/changes/<name>/"`
      - `evidence`: `""`

   c. **Actualiza `progress.md`**: agrega una entrada con la nueva funcionalidad activa, el cambio OpenSpec vinculado, el estado "in-progress" y los siguientes pasos (implementar tareas del spec).

   d. **Si no existe `feature_list.json`**: muestra una advertencia: "No se encontro feature_list.json. El cambio OpenSpec se creo pero no se vinculo al harness. Ejecuta primero la skill de harness-creator para inicializar el proyecto."

   e. **Verifica que feat-001 (setup) exista**: si es la primera feature funcional (no setup), asegurate de que feat-001 exista como dependencia. Si no existe, creala automaticamente con status "done" (setup completado).

5. **Muestra el estado final**
   ```bash
   openspec status --change "<name>"
   ```

**Salida**

Despues de completar todos los artefactos, resume:
- Nombre y ubicacion del cambio
- Lista de artefactos creados con descripciones breves
- Que esta listo: "Todos los artefactos fueron creados. Listo para implementacion."
- Sugerencia: "Ejecuta `/opsx:apply` o pideme implementar para empezar a trabajar en las tareas."

**Lineamientos Para Crear Artefactos**

- Sigue el campo `instruction` de `openspec instructions` para cada tipo de artefacto
- El esquema define que debe contener cada artefacto; siguelo
- Lee artefactos de dependencia para tener contexto antes de crear nuevos
- Usa `template` como estructura para tu archivo de salida; llena sus secciones
- **Cada tarea en `tasks.md` debe incluir su propio test**: especifica el archivo test y el comando para ejecutarlo. Si el test no existe, la tarea debe crearlo.
- **IMPORTANTE**: `context` y `rules` son restricciones para TI, no contenido del archivo
  - NO copies bloques `<context>`, `<rules>` ni `<project_context>` dentro del artefacto
  - Guian lo que escribes, pero nunca deben aparecer en la salida

**Reglas de Seguridad**
- Crea TODOS los artefactos necesarios para implementacion (segun `apply.requires` del esquema)
- Siempre lee artefactos de dependencia antes de crear uno nuevo
- Si el contexto es criticamente poco claro, pregunta al usuario; pero prefiere tomar decisiones razonables para mantener impulso
- Si ya existe un cambio con ese nombre, pregunta si el usuario quiere continuarlo o crear uno nuevo
- Verifica que cada archivo de artefacto exista despues de escribirlo y antes de pasar al siguiente
