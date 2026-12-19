# Proposal

## Why

SpecAgile 7.1.1 está sobre OpenSpec 2.1.0 y no tiene los presets que upstream agregó en 2.4.0 (`openspec preset add|update|extract`): `specagile preset list` responde `unknown command 'preset'` y el `config.yaml` del proyecto no acepta `presets:`. Los presets dependen de las acciones de ciclo de vida (2.3.0), del router (2.2.0) y de los checkouts dedicados de stores (2.4.0), así que un backport selectivo arrastraría conflictos en cadena y dejaría el historial fuera del modelo de merges del fork.

## What Changes

Se sincroniza con upstream por merge, una etapa por release (v2.2.0, v2.3.0, v2.4.1), y el fork solo adapta lo propio. Lo que traen esas versiones está especificado upstream y no se repite aquí: los changes `add-presets`, `archive/2026-11-27-add-lifecycle-actions`, `archive/2026-11-27-add-apply-lifecycle-checkpoints`, `archive/2026-11-27-add-create-archive-lifecycle-checkpoints`, `archive/2026-11-30-add-create-completed-checkpoint` y `archive/2026-12-10-add-dedicated-store-checkouts`, y las specs `lifecycle-actions`, `store-checkout-binding` y `opsx-*-skill`.

Decisiones propias de SpecAgile:

- `scripts/fork/sync-upstream.mjs --tag <tag>` mergea un tag de release de upstream. Lo trae con `--no-tags` a `refs/remotes/<remote>/tags/<tag>`, porque los tags de upstream (`v2.1.1`, `v2.1.2`…) tienen el mismo nombre que los del fork.
- El router de upstream (skill `openspec`) se instala como `specagile`, sin nombre anterior: un `openspec` de una instalación de OpenSpec nunca se migra ni se borra. Su texto sale de `router-fork.ts`, que suma `sa-specify`, `sa-plan`, `sa-tasks` y presenta `sa-audit` como la auditoría antes del PR.
- La instalación de skills pasa a ser la de upstream (texto empaquetado, sin Git ni red); el lock global registra `dariopalminio/specagile` en `v<versión>`.
- Presets, acciones de ciclo de vida y checkouts dedicados usan `specagile/config.yaml`, `.specagile.yaml` y `specagile/.local/`, y sus mensajes nombran `specagile`.
- `sa-specify` corre los checkpoints Create (antes y después de `new change`), como `sa-propose`; `sa-plan` y `sa-tasks` no corren acciones.

## Capabilities

### New Capabilities
<!-- Ninguna. -->

### Modified Capabilities
- `fork-upstream-sync`: sincronizar desde un tag de release de upstream.
- `fork-skill-names`: el router se instala como `specagile`.
- `fork-project-layout`: presets, acciones de ciclo de vida y checkouts dedicados usan el layout de SpecAgile.

## Impact

- Script: `scripts/fork/sync-upstream.mjs`, `test/fork/sync-upstream.test.ts`.
- Identidad y plantillas: `src/core/fork/identity.ts`, `src/core/fork/layout.ts`, `src/core/templates/workflows/router-fork.ts`, `src/core/templates/workflows/specify.ts`, `src/core/shared/skill-generation.ts`, `src/core/skill-installer.ts`, `src/core/global-skills.ts`.
- Rutas y mensajes: `src/core/presets/`, `src/core/lifecycle.ts`, `src/commands/lifecycle.ts`, `src/core/store/bind.ts`, `src/core/store/binding.ts`, `src/core/root-selection.ts`, `src/utils/change-metadata.ts`.
- Docs: `FORK.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md`, `docs-lab/`.
