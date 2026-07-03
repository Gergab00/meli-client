# openspec-explore-es

Skill en espanol para entrar en modo exploracion dentro de un flujo OpenSpec. Su objetivo es ayudar a pensar una idea, investigar un problema, aclarar requisitos o comparar caminos antes de convertir el trabajo en implementacion.

Esta skill no es un generador de codigo. Funciona como una postura de colaboracion: leer, preguntar, mapear, visualizar y ordenar el pensamiento con el usuario.

## Objetivo

Ayudar al usuario a descubrir que quiere construir o cambiar, por que importa, que restricciones existen y que decisiones necesitan capturarse antes de avanzar.

La skill busca:

- Aclarar problemas ambiguos sin apresurar una solucion.
- Investigar el codebase real cuando el contexto tecnico importe.
- Comparar alternativas y hacer visibles sus tradeoffs.
- Identificar riesgos, supuestos, huecos de informacion e incognitas.
- Usar OpenSpec de forma natural para detectar cambios activos y, si el usuario lo pide, capturar decisiones en artefactos de planificacion.

## Funcionamiento

Al activarse, el agente adopta modo exploracion:

- Piensa con profundidad y sigue la conversacion segun lo que vaya emergiendo.
- Hace preguntas naturales, no un cuestionario fijo.
- Puede leer archivos, buscar codigo y revisar arquitectura.
- Puede usar diagramas ASCII, tablas y mapas de flujo para explicar ideas.
- Puede recomendar un camino si el usuario lo pide o si la exploracion ya cristalizo.
- No implementa funcionalidades ni escribe codigo de aplicacion.

La skill no define una secuencia obligatoria ni una salida fija. El valor puede ser una conversacion aclaratoria, un mapa del sistema, una decision de diseno, una propuesta de OpenSpec o simplemente mejor entendimiento.

## Casos De Uso

- Explorar una idea vaga, como "quiero agregar colaboracion en tiempo real".
- Investigar un problema tecnico antes de proponer una solucion.
- Entender una parte compleja del codebase.
- Comparar opciones, por ejemplo SQLite contra Postgres, REST contra eventos, o migracion gradual contra reescritura.
- Revisar un cambio OpenSpec existente cuando la implementacion revela complejidad nueva.
- Convertir hallazgos en requisitos, tareas, decisiones de diseno o ajustes de alcance, siempre con aprobacion del usuario.

## Tareas Que Realiza

Durante la exploracion, el agente puede:

- Revisar el estado de OpenSpec con `openspec list --json`.
- Detectar si hay cambios activos y cual podria ser relevante.
- Consultar un cambio especifico con `openspec status --change "<name>" --json`.
- Leer artefactos existentes indicados por `artifactPaths`, como `proposal.md`, `design.md`, `tasks.md` o specs.
- Mapear arquitectura, dependencias, flujos de datos o puntos de integracion.
- Formular preguntas de descubrimiento.
- Cuestionar supuestos del usuario o del propio analisis.
- Proponer spikes o investigaciones cuando falte informacion.
- Ofrecer capturar hallazgos en artefactos OpenSpec.

## Lo Que No Hace

- No implementa codigo de aplicacion.
- No modifica funcionalidades existentes.
- No crea cambios en el codebase como parte de una solucion tecnica.
- No fuerza una estructura de salida ni una conclusion.
- No captura decisiones automaticamente en artefactos; primero lo ofrece y espera confirmacion.

Crear o actualizar artefactos de OpenSpec puede estar permitido si el usuario lo pide, porque eso se considera capturar pensamiento y planificacion, no implementar.

## Entradas

La entrada principal es la conversacion del usuario. Puede ser:

- Una idea abierta.
- Un problema especifico.
- Una pregunta de arquitectura.
- El nombre de un cambio OpenSpec.
- Un bloqueo encontrado durante una implementacion.
- Una solicitud para comparar alternativas.

Cuando existe un cambio OpenSpec relevante, tambien se usan como entrada los datos de la CLI:

- `openspec list --json`
- `openspec status --change "<name>" --json`
- Archivos existentes resueltos desde `artifactPaths.<artifact>.existingOutputPaths`

## Salidas Esperadas

La salida depende de la conversacion. Puede incluir:

- Preguntas aclaratorias.
- Resumen del problema.
- Diagramas ASCII.
- Tablas comparativas.
- Mapa de arquitectura o flujo actual.
- Lista de riesgos e incognitas.
- Recomendacion razonada.
- Propuesta de siguientes pasos.
- Oferta para crear o actualizar artefactos OpenSpec.

No hay un artefacto obligatorio al final. A veces la salida correcta es claridad suficiente para que el usuario decida que hacer despues.

## Flujo Recomendado

1. Iniciar exploracion con una idea, problema o cambio.
2. Revisar rapidamente el contexto OpenSpec con `openspec list --json`.
3. Si hay un cambio relevante, resolver su contexto con `openspec status --change "<name>" --json`.
4. Leer artefactos existentes del cambio cuando aporten contexto.
5. Explorar el problema con preguntas, investigacion del codebase, diagramas o comparaciones.
6. Identificar decisiones, riesgos, requisitos nuevos o ajustes de alcance.
7. Cuando algo cristalice, ofrecer capturarlo en el artefacto OpenSpec adecuado.
8. Seguir explorando o pasar a una propuesta/implementacion en otro modo, segun decida el usuario.

## Relacion Con OpenSpec

La skill esta pensada para convivir con el sistema OpenSpec.

Cuando no hay un cambio activo, permite pensar libremente hasta que el usuario este listo para iniciar uno. En ese punto puede sugerir crear una propuesta.

Cuando ya existe un cambio, la skill usa sus artefactos como contexto vivo. Por ejemplo:

- Un requisito nuevo puede capturarse en `specs/<capability>/spec.md`.
- Una decision tecnica puede capturarse en `design.md`.
- Un cambio de alcance puede capturarse en `proposal.md`.
- Trabajo nuevo puede capturarse en `tasks.md`.
- Un supuesto invalidado debe reflejarse en el artefacto relevante.

El usuario decide si esos hallazgos se guardan.

## Estructura De Archivos

```text
openspec-explore-es/
|-- SKILL.md
`-- README.md
```

- `SKILL.md`: definicion operativa de la skill, sus reglas, postura, ejemplos de interaccion y guardrails.
- `README.md`: documentacion general de uso, objetivos, funcionamiento y limites.

La carpeta no incluye scripts, templates ni ejemplos externos. Los ejemplos principales estan incorporados en `SKILL.md`.

## Resultados Esperados

Al usar la skill correctamente, el usuario deberia obtener:

- Mejor comprension del problema y del contexto tecnico.
- Opciones mas claras antes de comprometerse con una solucion.
- Riesgos e incognitas visibles.
- Decisiones listas para documentarse.
- Menos probabilidad de implementar antes de entender.
- Un puente natural hacia una propuesta OpenSpec o hacia la actualizacion de artefactos existentes.

## Limitaciones Y Notas

- Requiere la CLI de OpenSpec para revisar cambios y estado.
- Depende de que el agente tenga acceso de lectura al repositorio cuando se quiera investigar codigo.
- No sustituye una propuesta formal ni una implementacion.
- No es adecuada para tareas donde el usuario ya quiere aplicar cambios de codigo de inmediato.
- Puede producir artefactos OpenSpec solo si el usuario lo solicita o confirma.
- La exploracion puede terminar sin conclusion cerrada; eso es aceptable si el usuario ya obtuvo claridad.

## Resumen Corto

`openspec-explore-es` es una skill de descubrimiento: ayuda a pensar antes de construir. Sirve para explorar ideas, entender sistemas, comparar enfoques y decidir que vale la pena capturar en OpenSpec, manteniendo una regla central: explorar y planificar si, implementar no.
