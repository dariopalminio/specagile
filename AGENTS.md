# AGENTS.md

Guía para agentes (Claude Code, Codex, OpenCode) que trabajen en **SpecAgile**,
el fork de [OpenSpec](https://github.com/Fission-AI/OpenSpec) con flujo largo
comandos (`explore` → `specify` → `plan` → `tasks` → `implement` → `audit` → `archive`) y
flujo corto comandos (`propose` → `implement` → `archive`)


## Entorno

- Node >=22.20.0, `pnpm@10.34.5` (fijado en `packageManager`; usar Corepack).
- Windows 11: la suite upstream tiene fallos conocidos (rutas, shell Unix,
  permisos). Para línea base verde, usar WSL2 o filtrar por área:
  `pnpm test -- --run test/core/schemas test/core/skills test/commands`.

## Comandos

- Instalar: `pnpm install --frozen-lockfile`
- Compilar: `pnpm build`
- Test (acotado): `pnpm test -- --run <ruta>`
- CLI del fork: `node bin/specagile.js <comando>` (o `specagile` tras `pnpm link --global`).
- No ejecutar `specagile init`, `specagile update` (ni `openspec init`) en la raíz
  del fork: no es un proyecto de usuario, y `specagile` migraría su `openspec/`
  al layout nuevo.

## Sincronización con upstream

- Remoto `upstream` en **HTTPS**, no SSH: `https://github.com/Fission-AI/OpenSpec.git`.
- Sincronizar con `node scripts/fork/sync-upstream.mjs` (ver `FORK.md`), **nunca**
  con el botón "Sync fork" de GitHub ni con `git merge upstream/main` a pelo:
  reintroducen `website/`.
- Usar la CLI global de OpenSpec como herramienta estable; el fork es el objeto
  que se modifica (evitar el bootstrap circular).

## Rutas eliminadas a propósito (no restaurar, no "arreglar")

- `website/` — sitio de documentación, fuera de alcance del fork.
- `test/website-preview.test.ts` — test del sitio, huérfano tras eliminarlo.
- Los stores: `src/core/store/`, `src/commands/store.ts`, `src/cli/commands/store.ts`,
  `relationship-health.ts`, `working-set.ts`, `shared-gather.ts`, sus páginas de
  `docs-lab/` y sus tests. La lista completa, en `removed-paths.mjs`.
- `src/cli/commands/spec.ts` y los cinco tests que solo probaban los comandos
  `change` y `spec`: `change.interactive-show`, `change.interactive-validate`,
  `spec.interactive-show` y `spec.interactive-validate` en `test/commands/`, y
  `test/core/commands/change-command.list.test.ts`.

La lista canónica vive en `scripts/fork/removed-paths.mjs` (`FORK_REMOVED_PATHS`).
Si se añade una ruta, actualizar también la tabla de `FORK.md`:
`test/fork/fork-docs.test.ts` falla si no coinciden.

## Convención de commits

- Separar artefactos de OpenSpec (`openspec/changes/…`) del código (`src/`, `bin/`):
  un commit para la spec, otro para la implementación.
- Commits atómicos y con mensaje en imperativo. Preferir diffs pequeños para
  minimizar conflictos con upstream.

## Alcance del fork

El fork está sincronizado con upstream 2.4.1, que no trae `specify` ni `plan`. Estado del fork:

- Implementado: skills `sa-specify` y `sa-plan` (solo skills, perfil `core`; ver
  "Workflows added by this fork" en `FORK.md`). Separan la especificación del
  plan con el grafo de artefactos de `spec-driven` (el id `specs` y sus
  `requires`). No hay un esquema `three-step`.
- Sin código todavía: un template `implement` propio. Hoy el flujo es `specify` →
  `plan` → `apply`; el workflow `apply` usa el template de upstream
  (`apply-change.ts`), se instala como `sa-implement` y se activa con "specagile
  implement".
- Preset propio `bdd-cucumber` (`presets/`): deja los `.feature` como única
  especificación permanente. Son datos e instrucciones para el agente, no código
  de la CLI: no se toca `src/`. Lo acompañan `docs/guardrails/` y los scripts de
  `scripts/bdd-cucumber/`, que cada proyecto copia; ver "The bdd-cucumber preset"
  en `FORK.md`. Un cambio en uno de ellos se refleja en `presets/README.md` y en
  `test/fork/bdd-cucumber*.test.ts`.
- Si se agrega `implement`, va en un template propio del fork, como `specify` y
  `plan`. No renombrar `apply-change.ts` (es de upstream) ni sumar ids a
  `COMMAND_IDS`.
- Workflows retirados: `new`, `continue`, `ff`, `bulk-archive` y `onboard`
  (skills `sa-new-change`, `sa-continue-change`, `sa-ff-change`,
  `sa-bulk-archive-change` y `sa-onboard`) son de upstream y SpecAgile ya no
  los ofrece: quedan diez workflows, los del perfil `core`. La lista está en
  `RETIRED_SKILL_NAME_BY_WORKFLOW` (`src/core/fork/identity.ts`) y su
  comportamiento (perfiles guardados, avisos, textos) en
  `src/core/fork/retired-workflows.ts`; ver "Workflows removed by this fork" en
  `FORK.md`. `init` y `update` quitan esos skills. No borrar sus plantillas ni
  sacarlos de `COMMAND_IDS`: sirven para reconocer lo que escribió OpenSpec.
  `test/fork/retired-workflows.test.ts` falla si vuelve alguno.
- Comandos retirados: `specagile experimental` y los grupos `specagile change` y
  `specagile spec` (`list`, `show` y `validate`) son de upstream y SpecAgile ya
  no los ofrece. Quedan registrados, ocultos, solo para decir qué usar en su
  lugar. La tabla está en `src/core/fork/removed-commands.ts`; ver "Commands
  removed by this fork" en `FORK.md`. `specagile new change` sigue. No sacarlos
  de `CLI_SUBCOMMANDS`. Ningún mensaje debe recomendarlos:
  `test/fork/removed-commands.test.ts` falla si uno lo hace o si vuelve alguno.
- Ya los trae upstream, no son cambios del fork: `archive --skip-specs` y
  `skip_specs: true` en los metadatos del change (`.specagile.yaml` en el fork;
  upstream lo llama `.openspec.yaml`), las acciones de ciclo de vida
  (`lifecycle:`, `specagile lifecycle actions`) y los presets
  (`specagile preset add|update|extract`, `preset:` en `.specagile.yaml`). El
  fork solo adapta rutas y nombres; ver "Lifecycle actions and presets" en
  `FORK.md`.
- El router de upstream (skill `openspec`) se instala como `specagile`, desde
  `src/core/templates/workflows/router-fork.ts`; ver "The router skill" en
  `FORK.md`. No tiene nombre anterior: nunca se migra ni se borra un `openspec`.
- Paquete npm propio: `specagile` (`npm install -g specagile`), versión 2.1.0.
  Sin instalación standalone (`specagile install` solo indica npm) y sin
  telemetría; los enlaces y `feedback` van a `github.com/dariopalminio/specagile`.
  Publicar (`npm publish`) lo hace el mantenedor; no publicar desde un agente.
- Desde upstream 2.2, `init`/`update` instalan los skills con el texto que
  genera la CLI, sin Git ni red, vía el paquete `skills`
  (`src/core/skill-installer.ts`). La instalación global registra
  `dariopalminio/specagile` en el tag `v<versión>` en el lock de `skills`, para
  `npx skills update -g`: cada release debería tener ese tag en un commit cuyo
  `skills/` coincida con el paquete. Crear tags y publicar lo hace el mantenedor.
- Sincronizar con un release de upstream:
  `node scripts/fork/sync-upstream.mjs --tag v<versión>` (trae el tag sin pisar
  los tags del fork).
- Identidad SpecAgile (CLI `specagile`, skills `sa-*`): la fuente única es
  `src/core/fork/identity.ts`; ver "SpecAgile identity" en `FORK.md`. No editar
  las plantillas de upstream (`src/core/templates/workflows/`): la identidad se
  aplica al generar. Los mensajes de usuario dicen `specagile <comando>` y
  `test/fork/cli-name.test.ts` falla si queda un `openspec <comando>`. No renombrar
  `src/`, la carpeta `openspec/` de este repositorio (se opera con la CLI de
  OpenSpec upstream), los ids de workflow ni los archivos internos
  (`.openspec-target`, `.openspec-store/`).
- Layout de proyecto (`specs/`, `changes/` y `specagile/` en la raíz): la fuente
  única es `src/core/fork/layout.ts`, y la migración del layout `openspec/`
  anterior, `src/core/fork/layout-migration.ts`; ver "Project layout" en
  `FORK.md`. Las rutas del layout en `src/` se arman con ese módulo:
  `test/fork/layout.test.ts` falla si se arma una a mano. Los tests usan
  `test/helpers/layout.ts`, y `createFormerLayout` para el layout anterior.
- Sin stores: SpecAgile se orienta a monorepos y metarepos, y un comando usa la
  raíz más cercana, de la carpeta actual hacia arriba. `--store`, `store:`,
  `references:` y `defaultStore` solo existen en
  `src/core/fork/removed-stores.ts`, que los rechaza o avisa que se ignoran, y
  `src/core/fork/store-text.ts` los quita del texto de los skills al generarlos.
  `test/fork/no-stores.test.ts` falla si vuelven a entrar. En cada sync, revisar
  los tres archivos que indica "No stores" en `FORK.md`.
- Metadatos de cada change en `.specagile.yaml` (`CHANGE_METADATA_FILE_NAME` en
  `layout.ts`). Se lee también `.openspec.yaml` si el change no tiene
  `.specagile.yaml` (`getChangeMetadataFile`), y `update`/`init` lo renombran en
  los changes activos (`src/core/fork/change-metadata-migration.ts`). Las
  lecturas usan `getChangeMetadataFile`, nunca `path.join(changeDir,
  METADATA_FILENAME)`; las guardas de `test/fork/` fallan con un literal
  `.openspec.yaml` en `src/` o con un uso nuevo de `METADATA_FILENAME`. Los
  `.openspec.yaml` de la carpeta `openspec/` de este repositorio no se tocan.
  