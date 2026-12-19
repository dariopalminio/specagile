# Proposal

## Why

Un store es un repositorio de planificación aparte, registrado en cada máquina por un ID, que varios repos comparten. Sirve para polyrepos: permite que un repo clonado solo encuentre un plan que no tiene como carpeta padre. SpecAgile se orienta a monorepos y metarepos, donde el repositorio que contiene a los demás ya versiona las specs y los changes. Ahí el store no aporta nada y obliga a mantener registro, checkouts compartidos y dedicados, bindings, referencias, `--store` en doce comandos y un bloque de instrucciones en cada skill.

Un repo hijo dentro de un metarepo no necesita reemplazo: la CLI ya busca la planificación hacia arriba y pasa por encima del `.git` del hijo.

## What Changes

- **BREAKING**: se elimina `specagile store` con todos sus subcomandos (`setup`, `register`, `unregister`, `bind`, `unbind`, `remove`, `list`, `doctor`). Ejecutarlo explica que SpecAgile no tiene stores y termina con error.
- **BREAKING**: se elimina la opción `--store <id>`. Los comandos que la aceptaban la rechazan con un error claro, sin leer ni escribir nada.
- **BREAKING**: `store:` en `specagile/config.yaml` deja de elegir dónde se planifica. Un repo que solo tiene esa config se detiene con un error que dice cómo seguir, para que los artefactos no terminen en otro lugar sin aviso. Si el repo tiene su propia planificación, la línea se ignora con un aviso, como hoy.
- **BREAKING**: se elimina `references:`. Las referencias son IDs de stores y sin registro no se pueden resolver. La clave se ignora con un aviso, y las instrucciones ya no incluyen el índice de stores referenciados.
- **BREAKING**: se elimina `defaultStore` de la configuración global. Si quedó guardado, solo detiene los comandos que lo habrían usado, con la indicación de quitarlo.
- **BREAKING**: `specagile context` y `specagile doctor` describen una sola raíz. Su JSON pierde `members`, `store`, `references`, `root.store_id` y `root.binding`. `context` pierde `--code-workspace` y `--force`, que abrían la raíz junto a los stores referenciados; para abrir varias carpetas juntas está `specagile workset`.
- Los skills `sa-*`, el router `specagile` y las instrucciones del esquema `spec-driven` dejan de hablar de stores. Cada skill pierde un bloque de unas 150 palabras.
- Un repositorio que era un store sigue funcionando como cualquier proyecto de SpecAgile. SpecAgile no borra ni modifica stores, registros ni bindings que ya existan en la máquina.
- El código, los tests y las páginas de documentación de stores se eliminan del fork y se suman a las rutas que la sincronización con upstream mantiene fuera.

No cambian los worksets (`specagile workset`), los presets, las acciones de ciclo de vida ni el campo `initiative` de los metadatos de un change.

## Capabilities

### New Capabilities

- `fork-planning-root`: de dónde sale la planificación que usa un comando (la carpeta actual o una carpeta padre, nunca un store) y qué pasa con lo que quedó de los stores: comando, opción, claves de configuración y repositorios existentes. Reemplaza lo que dicen de los stores las specs heredadas de upstream.

### Modified Capabilities

- `fork-project-layout`: el layout deja de hablar de stores; se quita el requisito de los stores y el de los checkouts dedicados.
- `fork-global-folders`: los stores registrados dejan de ser parte de los datos globales.
- `fork-upstream-sync`: la lista de rutas eliminadas por el fork suma las de stores.

Las specs heredadas de upstream que nombran stores (`store-checkout-binding`, `cli-init`, `cli-view`, `schema-resolution`, `lifecycle-actions`, `context-injection`, `opsx-propose-skill`, …) quedan como están, igual que en los changes anteriores del fork: editarlas daría conflictos en cada sincronización. `fork-planning-root` rige para SpecAgile.

## Impact

- **Código eliminado**: `src/core/store/`, `src/commands/store.ts`, `src/cli/commands/store.ts`, `src/core/relationship-health.ts`, `src/core/working-set.ts`, `src/commands/shared-gather.ts` (unas 4.000 líneas) y sus tests (unas 8.700).
- **Código modificado**: `src/core/root-selection.ts`, `project-config.ts`, `references.ts`, `openspec-root.ts`, `init.ts`, `archive.ts`, `lifecycle.ts`, `presets/`, `config-schema.ts`, `global-config.ts`, `change-status-policy.ts`, `artifact-graph/instruction-loader.ts`, `completions/`, los comandos de `src/commands/` que aceptaban `--store`, `src/cli/index.ts`, `src/core/shared/skill-generation.ts`, `src/core/fork/` y `schemas/spec-driven/schema.yaml`.
- **Contratos JSON**: `root.source` queda en `nearest` o `implicit`; `context` y `doctor` cambian de forma; aparece el diagnóstico `stores_not_supported` y desaparecen los códigos de stores.
- **API del paquete**: `specagile` deja de exportar los módulos de stores.
- **Skills instalados**: los publicados hasta 7.2.0 mencionan `--store`. `specagile update` los reemplaza.
- **Documentación**: `README.md`, `docs-lab/`, `FORK.md`, `AGENTS.md` y `CHANGELOG.md`. `docs/` sigue describiendo OpenSpec, como hasta ahora.
- **Sincronización con upstream**: upstream mantiene los stores, así que los archivos compartidos que hoy los usan pueden dar conflictos cuando upstream los cambie. Ver design.md.
- **Versión**: es un cambio incompatible, para la próxima versión mayor (8.0.0). Publicarla lo hace el mantenedor.
- **Orden de archivado**: `sync-upstream-2-4-presets` y `add-audit-to-core-profile`, todavía activos, modifican requisitos que este change también modifica. Se archivan antes que este.
