# meli-client

Harness del proyecto para desarrollo confiable asistido por agentes en un codebase node.

## Modo de respuesta

Por defecto, responde de forma directa y minima: responde primero, sin razonamiento exploratorio, sin reafirmar la pregunta. Usa 1-4 viñetas cortas o un parrafo. Expande solo si el usuario pide detalle.

## Reglas de inicio

- Lee `AGENTS.md` o `CLAUDE.md` para reglas de trabajo del proyecto.
- Si la tarea requiere contexto de arquitectura, stack o decisiones, revisa `.github/ai/knowledge-base/index.md` primero.
- Ejecuta `./init.sh` (Linux/Mac) o `./init.ps1` (Windows) antes de editar codigo.
- No sobreescribas archivos de andamio (`.github/ai/*`) sin necesidad explicita.
- Una funcionalidad a la vez. Verifica antes de declarar terminado.

## Enlaces del andamio

- [Protocolo de sesion](.github/ai/session-entry-protocol.md)
- [Indice de conocimiento](.github/ai/knowledge-base/index.md)
- [Mapa del proyecto](.github/ai/project-map.md)
- [Guia de inicio rapido](.github/ai/quickstart-for-assistants.md)

---

*Este archivo es generado por harness-creator-es-plus. No elimines esta seccion de andamio.*