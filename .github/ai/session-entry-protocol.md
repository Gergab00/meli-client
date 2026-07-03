# Protocolo de Entrada de Sesion

## Secuencia de inicio

Al iniciar una sesion en este repositorio:

1. Carga `.github/copilot-instructions.md` para reglas globales.
2. Lee `AGENTS.md` o `CLAUDE.md` en la raiz del proyecto para reglas de trabajo.
3. Clasifica la consulta del usuario usando la tabla en `knowledge-base/index.md`.
4. Carga el archivo KB principal que corresponda a la tarea.
5. Si la confianza del KB es >= 0.90, puedes proceder sin leer fuentes.

## Condiciones de parada

Deja de cargar contexto cuando:

- La tarea es respondible con el contexto actual (confianza >= 0.80).
- El usuario pide avanzar directamente.

## Antes de editar

- Ejecuta `./init.sh` (Linux/Mac) o `./init.ps1` (Windows) para verificar que el entorno este sano.
- Lee `feature_list.json` para conocer la funcionalidad activa.

## Al cerrar sesion

- Actualiza `progress.md` con el estado actual.
- Actualiza `feature_list.json` con el nuevo estado de funcionalidad.
- Registra aprendizajes verificados en `.github/memories/` si aplica.
- Actualiza la knowledge-base si se descubrio o creo nuevo contexto relevante.

---

*Generado por harness-creator-es-plus. Version del andamio: 1.0.0*