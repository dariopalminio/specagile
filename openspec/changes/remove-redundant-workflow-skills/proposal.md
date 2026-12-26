# Proposal

## Why

SpecAgile ofrece quince workflows, pero sus dos flujos usan diez: los de abajo, `sa-update-change` para revisar un plan y `sa-sync-specs`, que usa `sa-archive`.

- **Flujo corto**: `sa-explore` → `sa-propose` → `sa-implement` → `sa-audit` → `sa-archive`
- **Flujo largo**: `sa-explore` → `sa-specify` → `sa-plan` → `sa-tasks` → `sa-implement` → `sa-audit` → `sa-archive`

Los otros cinco repiten lo que hacen estos o cubren casos que SpecAgile no busca atender. Agregan opciones al selector de perfil, filas a la tabla del router y secciones a la documentación, y obligan a elegir entre skills que hacen casi lo mismo.

## What Changes

- **BREAKING**: se retiran cinco skills. SpecAgile deja de ofrecerlos, instalarlos y distribuirlos:

  | Skill | Comando de chat | Qué se pierde | Qué usar |
  |---|---|---|---|
  | `sa-new-change` | `/opsx:new` | Crear un change vacío desde el chat | `sa-specify` o `sa-propose`, que crean el change |
  | `sa-continue-change` | `/opsx:continue` | Generar un artefacto por vez, con cualquier esquema | `sa-specify`, `sa-plan` y `sa-tasks`, una etapa por vez |
  | `sa-ff-change` | `/opsx:ff` | Generar de una vez los artefactos previos a la implementación | `sa-propose` |
  | `sa-bulk-archive-change` | `/opsx:bulk-archive` | Archivar varios changes juntos | `sa-archive`, una vez por change |
  | `sa-onboard` | `/opsx:onboard` | La guía interactiva del flujo | El router `specagile` y la guía de inicio rápido |

- **BREAKING**: `specagile init` y `specagile update` quitan esos cinco skills de los proyectos y de las carpetas globales donde estén instalados, y nombran los que quitaron. Un skill global con cambios del usuario sigue pidiendo confirmación antes de borrarse.
- **BREAKING**: un perfil `custom` que incluye alguno de los cinco sigue funcionando con los demás. Los retirados se ignoran con una nota que dice qué usar en su lugar.
- El selector de `specagile config profile` muestra los diez workflows que quedan.
- El router `specagile` y los demás skills dejan de nombrar los retirados.
- Se corrige una falla que ya existe en la 8.0.1 y que este change también encontraría: si queda un `sa-verify` global de la 6.0.0 o anterior, `specagile update` no puede actualizar los skills globales.

Qué no cambia:

- **La CLI.** Todos sus comandos siguen igual, incluidos `specagile new change`, `specagile instructions` y `specagile archive`.
- **El perfil `core`.** Ya no incluía ninguno de los cinco: quien lo usa no pierde skills.
- **`sa-update-change`, `sa-sync-specs` y el router.** `sa-sync-specs` no figura en los flujos de arriba, pero se queda: `sa-archive` lo usa para actualizar las specs.
- **La limpieza de los archivos `/opsx:*`.** SpecAgile no los genera: desde OpenSpec 2.0 cada comando de chat es un skill. `init` y `update` siguen quitando los que dejó OpenSpec 1.x, incluidos los de los cinco workflows retirados.
- **Los changes en curso.** Uno creado con un skill retirado se continúa con los demás.

## Capabilities

### New Capabilities

- `fork-workflow-set`: qué workflows ofrece SpecAgile, y qué pasa con lo que quedó de los que retiró: skills instalados, perfiles guardados y archivos de comandos de chat. Reemplaza lo que dicen de esos cinco workflows las specs heredadas de upstream.

### Modified Capabilities

- `fork-skill-names`: la tabla de nombres `sa-*` y la lista de frases de activación pierden los cinco workflows, y se aclara que sus nombres `openspec-*` se siguen reconociendo para migrar proyectos de OpenSpec. Se suma el caso de un `sa-verify` global que no se puede verificar.

Las specs heredadas de upstream que describen los cinco workflows (`opsx-new-skill`, `opsx-bulk-archive-skill`, `opsx-onboard-skill`, `cli-init`) quedan como están, igual que en los changes anteriores del fork: editarlas daría conflictos en cada sincronización. `fork-workflow-set` rige para SpecAgile.

## Impact

- **Listas de workflows y nombres**: `src/core/profiles.ts`, `src/core/fork/identity.ts`, `src/core/config.ts`, `src/core/shared/skill-generation.ts`, `src/core/onboarding-commands.ts`, `src/commands/config.ts`.
- **Quitar lo instalado**: `src/core/profile-sync-drift.ts`, `src/core/global-skills.ts`, `src/core/global-skill-changes.ts`, `src/core/migration.ts`, `src/core/released-output-sweep.ts`, `src/core/legacy-cleanup.ts`, `src/core/fork/former-skills.ts`, `src/core/init.ts`, `src/core/update.ts`.
- **Texto de los skills**: `src/core/templates/workflows/router-fork.ts` y la carpeta `skills/`, que pierde cinco subcarpetas. También desaparecen de `npx skills add dariopalminio/specagile`.
- **Plantillas de upstream**: los archivos de los cinco workflows se quedan en `src/core/templates/workflows/`. Hacen falta para reconocer y limpiar lo que escribió OpenSpec, y dejarlos evita conflictos en cada sincronización.
- **Documentación**: `README.md`, `README_ES.md`, `docs-lab/`, `docs/architecture/diagrams/skills-flowchart.mermaid`, `FORK.md`, `AGENTS.md` y `CHANGELOG.md`. El resto de `docs/` sigue describiendo OpenSpec, como hasta ahora.
- **Versión**: es un cambio incompatible, para la próxima versión mayor (9.0.0). Publicarla lo hace el mantenedor.
