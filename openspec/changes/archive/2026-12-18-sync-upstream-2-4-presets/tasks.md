## 1. Sincronización

- [x] 1.1 `sync-upstream.mjs --tag`, con tests y la opción en `FORK.md`
- [x] 1.2 Merge de upstream v2.2.0 (router, instalación sin red)
- [x] 1.3 Merge de upstream v2.3.0 (acciones de ciclo de vida)
- [x] 1.4 Merge de upstream v2.4.1 (presets, checkouts dedicados)

## 2. Adaptaciones del fork

- [x] 2.1 Router `specagile`: identidad, `router-fork.ts`, referencias con la identidad del fork
- [x] 2.2 Lock global con el repositorio del fork
- [x] 2.3 Rutas y mensajes de presets, acciones y checkouts dedicados con el layout y la CLI del fork
- [x] 2.4 Checkpoints Create en `sa-specify`
- [x] 2.5 Textos nuevos de upstream en `LAYOUT_TEXT_REPLACEMENTS`
- [x] 2.6 Test de punta a punta del flujo con presets (`test/fork/presets-flow.test.ts`)

## 3. Documentación y verificación

- [x] 3.1 `FORK.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md` y `docs-lab/`
- [x] 3.2 Suite completa en Windows comparada con la línea base
- [x] 3.3 Suite completa en Linux (Docker) y `pnpmDeps` de `flake.nix` para el lockfile nuevo. Verificado en CI, no en Docker: los jobs de Linux y Nix Flake Validation pasaron en bd4cb381 (run 50357133564) y toda la CI en el PR #15 (run 50424106322)
- [x] 3.4 Prueba manual con `node bin/specagile.js` en una carpeta aislada
