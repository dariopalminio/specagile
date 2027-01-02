# Tasks

Los tests se corren con `pnpm exec vitest run <rutas>` (`pnpm test -- --run <ruta>` no filtra). Los que ejecutan la CLI prueban `dist/`.

## 1. Política de verificación en el preset

- [ ] 1.1 En `test/fork/bdd-cucumber-preset.test.ts`, comprobar que `specagile instructions tasks --change <cambio> --json` devuelve las reglas de tareas del preset, que estas cubren sanity, el CI y la viñeta sin casilla, y que el preset no nombra comandos de `npm`, `pnpm` ni `yarn` (design D1). Se verifica viendo que la prueba de la política falla antes de 1.2 porque faltan las reglas.
- [ ] 1.2 En `presets/bdd-cucumber.yaml`, añadir a `rules.tasks` la verificación local y la regresión en el CI (design D1 a D3), y precisar `operations.apply.guidance` y el paso 2 de `bdd-cucumber-verify-features` (design D4). Se verifica con ese test en verde.

## 2. Guía

- [ ] 2.1 En `presets/README.md`, añadir el script `test:e2e:sanity` (design D5) y una tabla con lo que se ejecuta durante la implementación, al terminar y en el CI. Se verifica con 3.1 y con las pruebas de la guía en `bdd-cucumber-preset.test.ts`.
- [ ] 2.2 En `CHANGELOG.md`, sumar la entrada a `## Unreleased`, con el aviso de ejecutar `specagile preset update`. Se verifica comparándola con "What Changes" de proposal.md.

## 3. Verificación de conjunto

- [ ] 3.1 Ejecutar los scripts de la guía con Cucumber.js en un proyecto temporal fuera del repositorio, con escenarios `@smoke`, `@sanity`, `@regression` y `@api` en dos `.feature`: en Windows desde PowerShell y en Linux con Docker. Se verifica comparando los títulos de los informes con los de la spec, y registrando en design.md las versiones, los comandos y los casos.
- [ ] 3.2 En un proyecto temporal con el preset enlazado por ruta, escribir `tasks.md` con las instrucciones que devuelve la CLI en los casos "Cambio con E2E", "Cambio sin E2E modificados", "CI sin regresión" y "Regresión local opcional". Se verifica contrastando cada uno con su escenario, y el último con `all_done` en `specagile instructions apply --json`. El resultado se registra en design.md.
- [ ] 3.3 Ejecutar `test/fork/bdd-cucumber*.test.ts`, `test/fork/fork-docs.test.ts` y `openspec validate define-bdd-local-verification --strict`. Se verifica con todo en verde.

## Workflow follow-up

- Commits separados: los artefactos de `openspec/`, la implementación y el archivo del cambio.
- El mantenedor sube la rama. La CI ejecuta `test/fork/bdd-cucumber*.test.ts` en Windows, macOS y Linux.
- Después de integrar en `main`, ejecutar `specagile preset update` en los proyectos que enlazan el preset por URL, y revisar el `tasks.md` de su próximo cambio.
