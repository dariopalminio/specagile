# Proposal

> **Cambio retrospectivo.** La implementación precedió a esta especificación. El preset se construyó en la rama `feat/preset-bdd-cucumber` (ocho commits, de `4a7531a1` a `9074f2e1`, sobre `189fccf6`) sin un cambio de OpenSpec. Este cambio documenta lo construido, lo contrasta con el comportamiento esperado y corrige las discrepancias antes de integrar la rama.

## Why

Al archivar un cambio, SpecAgile deja la especificación en `spec.md`, un texto que ninguna prueba ejecuta y que puede alejarse del comportamiento real sin que nadie lo note. Un equipo que trabaja con BDD ya escribe esos mismos escenarios en archivos `.feature`, así que mantiene dos especificaciones de lo mismo.

El preset `bdd-cucumber` deja una sola: los `.feature` pasan a ser la especificación permanente, y un cambio se archiva cuando hay evidencia de que cada escenario se verificó.

## What Changes

- **Preset `bdd-cucumber`**. Se enlaza con `specagile preset add` y guía el flujo completo: cada requisito del delta pasa a una `Rule:` de un `.feature`, con sus escenarios 1:1, antes de implementar.
- **Un nivel de verificación por escenario**: E2E con Cucumber (sin etiqueta), `@api`, `@unit`, `@build` o `@manual`. Una API sin interfaz gráfica también tiene su `.feature` y no necesita Cucumber.
- **Guardrail** con las reglas `LSPEC-01` a `LSPEC-42`, para escribir, revisar y archivar.
- **Comprobación estática** de los `.feature`, que nombra la regla incumplida y el archivo.
- **Archivo protegido**: un script compara los deltas con los `.feature` y exige un informe de evidencia revisado y vigente antes de archivar.
- **Migración** de los `spec.md` heredados y de los `.feature` fuera de `specs/features/<dominio>/<capacidad>/`, sin perder requisitos.
- **Guía de uso** en `presets/README.md`, con ejemplos para ejecutar por ruta y por `ruta:línea`.

### Qué se corrige en este cambio

Al contrastar la implementación con la especificación aparecieron estas discrepancias:

| Discrepancia | Consecuencia |
|---|---|
| La prueba del archivo protegido no corre en la CI y usa el `specagile` instalado en la máquina | Una regresión en el paso de archivar pasa inadvertida |
| Esa prueba no cubre MODIFIED, REMOVED y RENAMED hasta el archivo, ni `@manual` pendiente, `spec.md` heredado o cambio sin deltas | Esos comportamientos solo se comprobaron a mano |
| Ninguna prueba enlaza ni carga `bdd-cucumber.yaml` | Un error en el preset se descubre al usarlo |
| La cabecera del preset indica enlazarlo desde `./tools` | El comando falla: la colección está en la raíz del repositorio |
| El README no dice qué hacer con un cambio sin deltas, ni que solo la comprobación estática cita `LSPEC-xx` | Quien archiva se queda sin indicaciones ante esos errores |
| Los comandos por ruta y por línea de la guía ejecutan también otros `.feature` si el proyecto define `paths` en la configuración de Cucumber.js. Apareció al ejecutarlos (tarea 5.2) | La selección no es la que promete la guía |
| Al archivar, `sa-archive` ofrece sincronizar el delta y mueve el cambio por su cuenta. La acción del preset solo lo evita en una viñeta sobre evidencia faltante. Apareció al recorrer el flujo (tarea 5.3) | Pueden quedar dos especificaciones permanentes y archivarse un cambio sin revisar su evidencia |
| `FORK.md`, `AGENTS.md`, `README.md` y `CHANGELOG.md` no mencionan el preset | No se descubre, y un sync con upstream no sabe que es del fork |

### Qué no cambia

- Un proyecto que no enlaza el preset funciona igual que antes. No se toca `src/`.
- Los cambios que ya estaban en curso al enlazarlo conservan su configuración.

## Capabilities

### New Capabilities
- `fork-bdd-cucumber-preset`: qué ofrece el preset `bdd-cucumber` a un proyecto que usa los `.feature` como especificación permanente: enlazarlo, escribir y comprobar los `.feature`, verificar cada escenario en su nivel, migrar las especificaciones heredadas y archivar con evidencia.

### Modified Capabilities

Ninguna. Enlazar, fijar y actualizar presets es de upstream y lo especifica su cambio `add-presets`, todavía activo en este repositorio. Este cambio no lo modifica.

## Impact

- **Ya en la rama**: `presets/bdd-cucumber.yaml`, `presets/README.md`, `docs/guardrails/bdd-cucumber-checklist.md`, `scripts/bdd-cucumber/`, `test/fork/bdd-cucumber.test.ts` y `docs-lab/preset-bdd-cucumber/`.
- **Pendiente**: pruebas en `test/fork/`, la cabecera del preset, `presets/README.md` y la documentación del fork.
- **Distribución**: el paquete npm no incluye el preset ni sus scripts. Se obtienen del repositorio, por ruta o por URL.
- **Requisitos para quien lo usa**: Node.js 22.20 o posterior y `specagile` en el PATH. Cucumber.js, solo si hay escenarios E2E.
- **Sin dependencias nuevas** en SpecAgile.
