# Tasks

Los tests se corren con `pnpm exec vitest run <rutas>` (`pnpm test -- --run <ruta>` no filtra). Los que ejecutan la CLI prueban `dist/`: correr `pnpm build` antes, y nunca mientras corre una suite.

## 1. Mensajes que recomiendan un comando retirado

- [x] 1.1 Cambiar los cinco mensajes de design D4 en `src/commands/show.ts`, `src/commands/validate.ts`, `src/commands/change.ts` y `src/core/validation/constants.ts`. Adaptar los tests que los fijan: `test/commands/show.test.ts` (sugerencia sin nombre y nombre ambiguo) y `test/commands/change.interactive-show.test.ts` y `change.interactive-validate.test.ts` (que se borran en 3.2). Sumar a `test/commands/validate.test.ts` el nombre ambiguo, y un change sin deltas cuyo error sugiere `specagile show <change-id> --type change --json --deltas-only`. Se verifica con `pnpm build` y esos tests.

## 2. Retirar los comandos

- [x] 2.1 Crear `src/core/fork/removed-commands.ts` con la tabla de design D1 y la función que arma el problema (`code`, `message`, `target`, `fix`) a partir del comando y sus argumentos. Se verifica en `test/fork/removed-commands.test.ts`: los siete comandos, un grupo sin subcomando, con uno desconocido y con opciones antes del subcomando (`change --json list`), y un ítem llamado como un subcomando (`change show list`).
- [x] 2.2 En `src/cli/index.ts`, reemplazar el comando `experimental`, el grupo `change`, `failChangeCommand` y `registerSpecCommand` por el registro oculto de los tres nombres, y borrar `src/cli/commands/spec.ts`. Quitar `change` y `spec` del primer nivel de `src/core/completions/command-registry.ts`. No tocar `new change` ni `CLI_SUBCOMMANDS`. Se verifica con `pnpm exec tsc --noEmit`, `pnpm lint`, `test/core/completions/command-registry.test.ts` y `test/fork/identity.test.ts`.
- [x] 2.3 Crear `test/fork/removed-commands-cli.test.ts`, con carpetas globales aisladas, y cubrir los escenarios de "Un comando retirado dice qué usar en su lugar", "La ayuda y el autocompletado ofrecen solo comandos disponibles" y "Los comandos vigentes hacen lo que hacían los retirados". Incluye que `experimental --tool claude` no crea nada, un solo documento JSON en la salida estándar, y los reemplazos desde una subcarpeta con las rutas armadas con `path.join`. Se verifica con `pnpm build` y ese test.
- [x] 2.4 Adaptar los tests que ejecutan los comandos retirados (design D5): `test/commands/spec.test.ts`, `artifact-workflow.test.ts` (`experimental --tool` pasa a `init --tools`), `presets.test.ts`, `preset-downloads.test.ts`, `show.test.ts` y `validate.enriched-output.test.ts`; y en `test/cli-e2e/`, `basic.test.ts`, `validate-scenario-loss.test.ts`, `validate-task-checkboxes.test.ts`, `validate-task-numbering.test.ts` y `startup-modules.test.ts` (sus entradas `change` y `spec`). Se verifica con esos tests, y con que `spec.test.ts` siga probando `--requirements`, `--no-scenarios` y `-r`.
- [x] 2.5 En `docs-lab/reference/cli.md`, reemplazar la tabla "Deprecated" y las secciones `specagile change` y `specagile spec` por una sección "Removed commands" con el reemplazo de los siete y las diferencias de proposal.md. Se verifica ejecutando cada reemplazo de la tabla en un proyecto de prueba y siguiendo los enlaces de la página.
- [x] 2.6 En `CHANGELOG.md`, `## Unreleased`: sumar a Breaking Changes los siete comandos, su reemplazo y las diferencias para scripts, con la sugerencia de regenerar el autocompletado. La frase sobre la CLI en la entrada de los skills ya habla solo de ese retiro: no hace falta cambiarla. Se verifica comparando la entrada con las dos tablas de proposal.md.

## 3. Borrar el código sin uso

- [x] 3.1 En `src/commands/change.ts` y `src/commands/spec.ts`, borrar lo que indica design D2 y corregir los comentarios sobre los comandos por sustantivo. Quitar de `test/core/commands/change-command.show-validate.test.ts` los casos de `validate` y `list`, y probar con `show` que se conserva el título escrito por el autor. Se verifica con `pnpm exec tsc --noEmit --noUnusedLocals` sin avisos en esos dos archivos, `pnpm lint`, ese test, `test/core/commands/spec-command.security.test.ts`, `test/commands/show.test.ts` y `test/commands/show-diff.test.ts`.
- [x] 3.2 Borrar los cinco tests de design D5 que solo prueban los comandos retirados. Sumar esas rutas y `src/cli/commands/spec.ts` al final de `FORK_REMOVED_PATHS` y a la tabla de `FORK.md`, y adaptar `test/fork/removed-paths.test.ts` con un caso propio para las seis. Se verifica con ese test, `test/fork/fork-docs.test.ts` y `test/fork/sync-upstream.test.ts`.

## 4. Mantener los comandos afuera

- [x] 4.1 Sumar a `test/fork/removed-commands.test.ts` las guardas de design D6. Se verifica corriéndolo, y viendo que falla y nombra el comando y la línea al agregar a mano un mensaje con `specagile change show` en `src/commands/show.ts` y una entrada `spec` en `COMMAND_REGISTRY`, que después se quitan.
- [x] 4.2 En `FORK.md`, agregar la sección "Commands removed by this fork" (design D6), con qué lado conservar en cada archivo de design D2 y D4, y corregir la frase de "Workflows removed by this fork" que dice que los comandos de la CLI quedan como en upstream. En `AGENTS.md`, sumar los comandos retirados al alcance y `src/cli/commands/spec.ts` y sus tests a las rutas eliminadas. Se verifica con `test/fork/fork-docs.test.ts` y siguiendo los enlaces nuevos.

## 5. Verificación de conjunto

- [x] 5.1 Suite completa en Windows, comparada con la de la rama antes del change: ningún fallo nuevo fuera de los conocidos de la máquina. Registrar el resultado en "Verification record" de `FORK.md`.
- [x] 5.2 Suite completa en Linux (Docker, usuario sin privilegios, checkout con LF).
- [ ] 5.3 CI en verde en `windows-latest`, macOS y `ubuntu-latest`, con `test/fork/removed-commands-cli.test.ts`, que prueba los reemplazos desde una subcarpeta. Requiere que el mantenedor suba la rama.
- [x] 5.4 Prueba manual con `node bin/specagile.js` en un proyecto de prueba fuera del repositorio, desde la raíz y desde una subcarpeta: los siete comandos retirados, en texto y con `--json`, y el reemplazo que nombra cada uno. Comprobar también `new change`, `view`, `templates` y `workset list`. Cada salida coincide con los escenarios de `fork-command-set`.

## Workflow follow-up

- Commits separados para los artefactos de `openspec/` y para el código.
- Archivar después de `remove-redundant-workflow-skills`. Las specs heredadas de upstream sobre estos comandos quedan como están.
- Publicar 9.0.0 y crear su tag lo hace el mantenedor.
