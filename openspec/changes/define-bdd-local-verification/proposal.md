# Proposal

## Why

El preset `bdd-cucumber` no dice qué pruebas E2E exige la comprobación final de un cambio, así que cada `tasks.md` elige una selección distinta. En el primer proyecto que lo usa, un cambio pidió las pruebas de sus `.feature` más la selección sanity, y los tres siguientes pidieron la regresión completa, que el CI repite en cada pull request.

## What Changes

- **En local se exigen dos ejecuciones.** La tarea final de comprobación pide todos los E2E de los `.feature` que el cambio añade o modifica, y la selección sanity (`@smoke` y `@sanity`) de toda la suite. Si el cambio no toca ningún `.feature` con E2E, pide solo la selección sanity.
- **La regresión completa queda para el CI** cuando el proyecto la ejecuta antes de fusionar. Si no lo hace, la tarea la exige en local.
- **La regresión local puede proponerse como opcional**, con su motivo, en un cambio que afecta a varios componentes o de alcance incierto. Dejarla sin hacer no impide completar el cambio.
- **Al implementar y al verificar**, el preset deja claro que se ejecutan los E2E del cambio, no la suite entera.
- **La guía suma un comando** para ejecutar la selección sanity, y una tabla con lo que se ejecuta en cada momento.

Los demás controles de la tarea final, como el lint, los tipos y las pruebas de otros niveles, no cambian.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `fork-bdd-cucumber-preset`: suma qué E2E exigen las tareas en local y cuáles quedan para el CI, y un comando de la guía para la selección sanity.

## Impact

- **Archivos**: `presets/bdd-cucumber.yaml`, `presets/README.md`, `test/fork/bdd-cucumber-preset.test.ts` y `CHANGELOG.md`. No se toca `src/`.
- **Proyectos que enlazan el preset por URL**: lo reciben al ejecutar `specagile preset update`. No tienen que volver a copiar el guardrail ni los scripts.
- **Cambios en curso**: un `tasks.md` ya escrito no cambia.
- **Sin dependencias nuevas.**
