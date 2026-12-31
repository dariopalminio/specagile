# Tasks

La implementación precedió a esta especificación. El grupo 1 registra lo que ya estaba en la rama y con qué se comprobó, según la sección "Verificación" de design.md. Lo que sigue abierto no tiene evidencia todavía.

Los tests se corren con `pnpm exec vitest run <rutas>` (`pnpm test -- --run <ruta>` no filtra). Los que ejecutan la CLI prueban `dist/`: correr `pnpm build` antes.

## 1. Implementado antes de este cambio

- [x] 1.1 Preset `presets/bdd-cucumber.yaml`, con su contexto, reglas y tres acciones automáticas (design D1 y D2). Comprobado al enlazarlo en un proyecto temporal: `specagile lifecycle actions` muestra las tres, un cambio nuevo lo usa y uno anterior conserva su configuración.
- [x] 1.2 Comprobación estática `scripts/bdd-cucumber/check-living-spec.mjs` (design D3). Comprobado con `test/fork/bdd-cucumber.test.ts`: 17 de 17 en Windows.
- [x] 1.3 Archivo protegido `scripts/bdd-cucumber/archive-bdd.mjs` (design D4 y D5). Comprobado con `scripts/bdd-cucumber/archive-bdd.test.mjs`, y a mano con las operaciones que esa prueba no cubre.
- [x] 1.4 Guardrail `docs/guardrails/bdd-cucumber-checklist.md`, guía `presets/README.md` y nota `docs-lab/preset-bdd-cucumber/`. Comprobado ejecutando los comandos de instalación de la guía en PowerShell y la comprobación estática sobre su archivo mixto.

## 2. Pruebas que faltan en la CI

- [x] 2.1 Pasar `scripts/bdd-cucumber/archive-bdd.test.mjs` a `test/fork/bdd-cucumber-archive.test.ts`, con la CLI de la rama en el PATH (design D7), y borrar el original. Se verifica con ese test, y viendo que falla al quitar a mano la comparación de huellas de `archive-bdd.mjs`, que después se restaura.
- [x] 2.2 Sumar a ese test los escenarios de la spec que hoy solo se comprobaron a mano: MODIFIED, REMOVED y RENAMED hasta archivar, escenario de más, `@manual` pendiente, `spec.md` heredado, cambio con `skip_specs: true` y segundo `--prepare` que conserva el informe. Las rutas se arman con `path.join`. Se verifica con ese test.
- [x] 2.3 Crear `test/fork/bdd-cucumber-preset.test.ts`: enlaza la raíz del repositorio en un proyecto temporal con carpetas globales aisladas y cubre los escenarios de "El preset se aplica solo a los cambios que lo usan" y "Consultar las acciones". Se verifica con ese test, y viendo que falla al agregar a mano un campo desconocido en `bdd-cucumber.yaml`, que después se quita.

## 3. Correcciones del preset y su guía

- [x] 3.1 Corregir la cabecera de `presets/bdd-cucumber.yaml`: la colección es la raíz del repositorio, no `./tools`. Se verifica ejecutando el comando de la cabecera en un proyecto temporal con la copia en `../specagile`.
- [x] 3.2 En `presets/README.md`, indicar cómo archivar un cambio sin deltas (design D9) y aclarar que los códigos `LSPEC-xx` son de la comprobación estática, mientras que los errores del script de archivo nombran el archivo, la regla o el escenario. Se verifica archivando un cambio con `skip_specs: true` según la guía y comparando los mensajes con los del script.
- [x] 3.3 En `presets/README.md`, separar el script de la suite completa del que ejecuta una ruta, y advertir que `paths` se suma a la selección (design D8). Surgió de 5.2. Se verifica repitiendo 5.2 con la configuración de la guía y otro `.feature` como control.
- [x] 3.4 En `presets/bdd-cucumber.yaml`, hacer que la acción previa al archivo sustituya la sincronización y el traslado de `sa-archive` por `archive-bdd.mjs` (design D5). Surgió de 5.3. Se verifica archivando el cambio de 5.3 con la acción corregida: solo queda el `.feature`.

## 4. Documentación del fork

- [x] 4.1 En `FORK.md`, agregar una sección sobre el preset: qué archivos son del fork, que `presets/` no existe en upstream, qué pruebas lo protegen y qué revisar si un sync cambia el formato de los presets o las acciones. En `AGENTS.md`, sumarlo al alcance del fork. Se verifica con `test/fork/fork-docs.test.ts` y siguiendo los enlaces nuevos.
- [x] 4.2 En `README.md`, enlazar `presets/README.md` desde la línea que presenta los presets, y en `CHANGELOG.md`, sumar la entrada a `## Unreleased`. Se verifica siguiendo los enlaces y comparando la entrada con "What Changes" de proposal.md.

## 5. Verificación de conjunto

- [x] 5.1 Contrastar cada escenario de la spec con una prueba o con una comprobación registrada en design.md. Se verifica con una tabla sin filas vacías y con `openspec validate add-bdd-cucumber-preset --strict`. Una diferencia se resuelve antes de archivar.
- [x] 5.2 Ejecutar los selectores de la guía con Cucumber.js en un proyecto temporal fuera del repositorio (design D8): los dos comandos por ruta y el comando por línea. Se verifica comparando los títulos de los informes con los de "Los escenarios se ejecutan por ruta o por ruta y línea", y registrando en design.md las versiones, los comandos y los casos ejecutados.
- [x] 5.3 Recorrer el flujo completo con un agente en un proyecto temporal: `sa-propose`, `sa-implement` y `sa-archive`, con un E2E y un `@api`. Se verifica con los escenarios "Implementar un cambio" y "Falta un escenario al archivar", y con el cambio archivado junto a su informe.
- [x] 5.4 `pnpm build`, `pnpm lint` y la suite completa en Windows, comparada con la de `189fccf6`: ningún fallo nuevo fuera de los conocidos de la máquina. Registrar el resultado en "Verification record" de `FORK.md`.
- [ ] 5.5 CI en verde en `windows-latest`, macOS y `ubuntu-latest`, con las tres pruebas `test/fork/bdd-cucumber*.test.ts`. El job de Node.js 22.20.0 confirma `import.meta.main`. Requiere que el mantenedor suba la rama.

## Workflow follow-up

- Commits separados: los artefactos de `openspec/`, las correcciones de código, el avance de las tareas y el archivo del cambio.
- Archivar en la rama, después de 5.5 y antes de integrarla.
- Después de integrar en `main`, enlazar el preset por URL en un proyecto nuevo. Antes no se puede: `preset add` toma el último commit de la rama predeterminada.
