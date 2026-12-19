# Design

## Context

Motivación y alcance: proposal.md. Lo que condiciona el enfoque:

- **La resolución de la raíz pasa por los stores.** `src/core/root-selection.ts` resuelve en orden: `--store`, la raíz más cercana, su `store:`, `defaultStore` y los stores registrados. Todos los comandos la usan, así que los stores no son un módulo aislado como la telemetría.
- **Otras funciones usan archivos de `src/core/store/`.** Los worksets, `file-state.ts`, `openers.ts`, `openspec-root.ts` y `shared-output.ts` usan `StoreError` y `StoreDiagnostic` (`errors.ts`). Los presets usan `envWithoutGitRepoLocation` y `repoNameFromGitUrl` (`git.ts`). `workset-input.ts` y `workset-prompts.ts` usan `expandUserPath` (`operations.ts`). `references.ts` tiene además `sanitizeInline` y los escapes de las etiquetas de las instrucciones, que no son de stores.
- **Las plantillas de skills de upstream no se editan** (AGENTS.md). Hoy el texto generado pasa por `applyForkIdentity`, que tiene inversa exacta (`withUpstreamIdentity`), y los skills propios (`audit.ts`, `router-fork.ts`) derivan del texto de upstream con tablas de reemplazos.
- **`former-skills.ts` reconoce un `openspec-*` sin editar** comparándolo con lo que genera esta versión. OpenSpec 2.4.1 escribe el bloque de stores: si solo se compara con el texto sin stores, esos skills pasarían a verse como editados y no se migrarían.
- **Upstream mantiene los stores.** Desde v2.0.0, cuatro commits tocaron ese código (#2305, #2365, #2392, #2394). Las rutas eliminadas se sacan solas en cada sync (`FORK_REMOVED_PATHS`); los archivos compartidos, no.
- **Comprobado en 7.2.0**: desde un repo Git anidado en un metarepo, `list --json` y `context --json` ya devuelven la raíz del metarepo. La búsqueda no se detiene en `.git`.

## Goals / Non-Goals

**Goals:**
- Que no quede código de stores que mantener, salvo un módulo chico que rechaza lo anterior con un mensaje claro.
- Que nada que hoy va a un store termine en otro lugar sin aviso.
- Que cada sync con upstream avise si vuelve a entrar algo de stores.

**Non-Goals:**
- Un mecanismo nuevo para polyrepos, o un comando que convierta un store en metarepo.
- Borrar stores, registros, bindings o `defaultStore` de la máquina del usuario.
- Cambiar los worksets, salvo el origen de tres imports y su documentación.
- Quitar `initiative: { store, id }` de los metadatos de un change. Ningún comando lo usa y rechazarlo rompería changes archivados.
- Editar `docs/` o las specs heredadas de upstream.

## Decisions

### D1. Eliminar el código, no esconderlo

El fork dejó la telemetría y la instalación standalone en el árbol sin llamarlas. Acá no alcanza: la resolución de la raíz seguiría pasando por el registro, los bindings y los punteros, que es la complejidad que se quiere quitar.

*Alternativa descartada*: esconder `specagile store` y `--store` y dejar el resto. Daría menos conflictos en los syncs, pero un `store:` o un `defaultStore` seguirían cambiando dónde se escribe.

### D2. Lo que usan otras funciones se muda a `src/core/fork/`

| Símbolos | De | A |
|---|---|---|
| `StoreError`, `StoreDiagnostic`, `makeStoreDiagnostic` | `store/errors.ts` | `fork/diagnostics.ts` |
| `envWithoutGitRepoLocation`, `repoNameFromGitUrl` | `store/git.ts` | `fork/git-env.ts` |
| `expandUserPath` | `store/operations.ts` | `fork/user-path.ts` |

Conservan los nombres de upstream, como `OPENSPEC_DIR_NAME` y compañía: en cada archivo que los usa cambia solo la línea del import. Un comentario en `diagnostics.ts` explica que el nombre es de upstream y que ya no tiene que ver con stores.

`references.ts` se queda en su lugar, reducido a `sanitizeInline`, `escapeEnvelopeTags` y `escapeEnvelopeAttribute`. Son defensas contra texto hostil, y si upstream las corrige conviene que el sync lo muestre en ese archivo.

*Alternativa descartada*: dejar `src/core/store/` con esos archivos. Habría que listar uno por uno los demás en `FORK_REMOVED_PATHS`, y un archivo nuevo de upstream en esa carpeta entraría sin aviso.

### D3. `root-selection.ts` queda con dos orígenes

`resolveOpenSpecRoot` pasa a ser:

1. `store` o `storePath` presentes → error `stores_not_supported`.
2. Raíz más cercana. Si solo tiene config y declara `store:` → el mismo error. Si no, avisos por las claves ignoradas (D5) y `source: 'nearest'`.
3. Sin raíz y con `defaultStore` guardado → el mismo error.
4. Sin raíz → `no_openspec_root`, o `source: 'implicit'` para los comandos que lo permiten, como hoy.

Se van `withStoreFlag`, `isStoreSelectedRoot`, `emitStoreRootBanner`, `findDeclaringProjectRoot`, `toRootOutput` con `store_id` y `binding`, y el campo `recovery` de los diagnósticos, que solo usaban los checkouts dedicados. Cada `withStoreFlag(root, 'specagile …')` queda como el comando solo. Esas líneas ya difieren de upstream por el nombre de la CLI, así que no suman puntos de conflicto.

*Alternativa descartada*: dejar `withStoreFlag` y `isStoreSelectedRoot` como funciones que no hacen nada. Ahorra diff y deja en archive, status y validate ramas que nunca se ejecutan.

### D4. Un solo módulo rechaza lo anterior

`src/core/fork/removed-stores.ts` (propio del fork) tiene el código `stores_not_supported`, los mensajes y la lectura de las claves viejas. Es el único lugar de `src/` que conoce `--store`, `store:`, `references:` y `defaultStore`.

- **Opciones**: los doce comandos que declaraban `--store` y `--store-path` las siguen declarando, ocultas, con una función `addRemovedStoreOptions(command)`. Es la idea que upstream ya usa con `--store-path`. Sin ellas, Commander daría un error genérico, y `show`, que admite opciones desconocidas, respondería "too many arguments".
- **Comando**: `specagile store` queda oculto junto a `install` en `src/cli/index.ts`, acepta cualquier argumento y opción, imprime el mensaje y sale con 1. `store` sigue en `CLI_SUBCOMMANDS`, que un test compara con los comandos registrados.
- **`defaultStore`**: sale de `GlobalConfigSchema`, `GlobalConfig` y `KNOWN_TOP_LEVEL_KEYS`. El esquema usa `passthrough`, así que una config que lo tenga sigue siendo válida, y `config unset` no valida claves conocidas, así que lo puede quitar.

### D5. Dónde se detiene y dónde solo avisa

El criterio: si hoy la clave decide dónde se escribe, el comando se detiene; si no, avisa.

| Situación | Hoy | Después |
|---|---|---|
| `--store`, `--store-path` | usa el store / error | error |
| `store:` sin `specs/` ni `changes/` | usa el store | error |
| `store:` con planificación propia | aviso, se ignora | aviso, se ignora |
| `references:` | índice en las instrucciones | aviso, se ignora |
| `defaultStore` sin raíz | usa el store | error |
| `defaultStore` con raíz | sin efecto | sin efecto |
| Stores registrados, sin raíz | error que los lista | igual que sin stores |

Los avisos salen por stderr desde la resolución de la raíz, una vez por comando. `doctor` los repite en `status` con los códigos `config_store_ignored` y `config_references_ignored`. La presencia de `store:` se decide por la clave, sin validar su valor.

Una config que no es YAML válido y está sola deja de dar `invalid_store_pointer`: queda el aviso actual de `readProjectConfig` ("could not parse … ignoring it"), y `validate` la sigue informando como error.

### D6. `init` y `update` en un repo que apuntaba a un store

`init` pierde el modo de solo integraciones. Su guarda usa el mismo chequeo de D3 y falla antes de la limpieza, los skills y las preguntas. El movimiento de `openspec/` a `specagile/` va antes de la guarda, como hoy: no cambia contenidos, y el mensaje puede nombrar el archivo que queda.

`update` sigue funcionando ahí. No usa la planificación, y hace falta para traer los skills sin `--store`.

### D7. El texto de los skills: una tabla que quita los stores

`src/core/fork/store-text.ts` exporta `STORE_TEXT_REPLACEMENTS` (texto exacto de upstream → texto sin stores, de mayor a menor longitud) y `withoutStoreText(template)`, que la aplica a `description`, `instructions` y `references`. `allSkillTemplates()` la aplica a cada plantilla. Va escrita con los nombres de OpenSpec y antes de `applyForkIdentity`.

- El bloque `STORE_SELECTION_GUIDANCE` entra por su constante, así que los cambios de upstream en ese texto no rompen la tabla.
- En el chequeo del proyecto (`project-root.ts`), el párrafo que reconocía un store roto por el comienzo del mensaje pasa a una regla general: si `root` es `null` y el error no es `no_openspec_root`, detenerse y mostrar su mensaje y su `fix`. Cubre `stores_not_supported` sin nombrar stores, y también `former_layout`. El párrafo de `recovery` se quita, porque ningún código lo emite.
- `specify.ts`, `plan.ts` y `tasks.ts` son del fork: se editan directamente.
- `schemas/spec-driven/schema.yaml` ya está editado por el fork: se quitan ahí las frases de stores, y se actualiza la página de `docs-lab` que lo cita.

*Alternativas descartadas*:
- Sumarlo a `applyForkIdentity`. Esa traducción tiene que poder deshacerse, y un borrado no se puede deshacer.
- Editar `store-selection.ts` y `project-root.ts`. AGENTS.md no permite editar las plantillas de upstream, y se perdería el texto que hace falta en D8.

### D8. Seguir reconociendo lo que escribió OpenSpec

`skill-generation.ts` exporta también las plantillas sin pasar por la tabla. `currentSkillTexts` (`former-skills.ts`) compara un skill anterior con las dos formas, como ya hace con `FORMER_TEMPLATE_BY_WORKFLOW` para `verify`. Las plantillas de comandos 1.x (`getCommandTemplates`) no pasan por la tabla: solo sirven para reconocer archivos viejos.

### D9. `.openspec-store/` se sigue reconociendo

`STORE_METADATA_FILE` y `isPlanningDirectory` quedan en `layout.ts`. Quien también usa OpenSpec puede tener un store en `~/openspec/specs/`; sin ese chequeo, su carpeta personal parecería un proyecto con el layout anterior y SpecAgile pediría migrarla. `classifyOpenSpecDir` pasa a usar la función de `layout.ts` en vez de su copia. SpecAgile nunca escribe esa carpeta.

### D10. Contratos JSON

| Salida | Queda | Se va |
|---|---|---|
| `root` (todos) | `path`, `source` (`nearest`, `implicit`) | `store_id`, `binding`; `store`, `declared`, `global_default` |
| `context` | `root` (con `role`), `status` | `members` |
| `doctor` | `root` (con `healthy` y `status`), `status` | `store`, `references` |
| `instructions` | igual | `references` |
| `status` | igual; `actionContext` como hoy en un proyecto | `--store` en `nextSteps` |

`context` se conserva porque los skills lo usan para obtener `root.path`. Pierde `--code-workspace` y `--force`: sin referencias escribiría un workspace de una sola carpeta, y los worksets ya cubren abrir varias. `working-set.ts`, `relationship-health.ts` y `shared-gather.ts` se eliminan, y `doctor` usa `inspectOpenSpecRoot` directamente.

### D11. Rutas eliminadas y guarda para los syncs

`FORK_REMOVED_PATHS` suma, agrupadas con un comentario:

- **Código**: `src/core/store`, `src/commands/store.ts`, `src/cli/commands/store.ts`, `src/core/relationship-health.ts`, `src/core/working-set.ts`, `src/commands/shared-gather.ts`.
- **Documentación**: `docs-lab/multi-repo/stores.md`, `docs-lab/reference/configuration/stores.md`.
- **Tests**: `test/core/store`, `test/core/relationship-health.test.ts`, `test/core/working-set.test.ts`, `test/cli-e2e/store-lifecycle.test.ts`, `test/cli-e2e/view-store-resolution.test.ts`, y en `test/commands/`: `store`, `store-action-context`, `store-git`, `store-phantom-root`, `store-references`, `store-remote`, `store-remove-nested`, `store-root-selection`, `store-setup-no-init-git`, `dedicated-store-checkout`, `declared-store-fallback` y `global-default-store` (`.test.ts`).

`test/helpers/store-git.ts` se queda: lo usan `basic`, `update` y `package-install-scripts`.

`test/fork/no-stores.test.ts` falla si en `src/` aparece un import de `store/`, un `--store` o un `defaultStore` fuera de `removed-stores.ts` y de las plantillas de upstream; si una entrada de `STORE_TEXT_REPLACEMENTS` no aparece en ninguna plantilla; o si un skill generado, o un archivo de `skills/`, menciona stores. Sigue el patrón de `cli-name.test.ts`, con excepciones explícitas y su motivo.

### D12. Tests de los archivos compartidos

Los archivos eliminados prueban también comportamiento que sigue: la resolución desde subcarpetas, la raíz implícita y los errores sin raíz. Antes de borrarlos, cada caso que no depende de un store pasa a `test/fork/planning-root.test.ts`, que además cubre los escenarios de `fork-planning-root`. Los repos anidados y las rutas se arman con `path.join` y `git init` en una carpeta temporal.

## Risks / Trade-offs

- **[Más conflictos al sincronizar en archivos compartidos, sobre todo `root-selection.ts`, `project-config.ts`, `init.ts` y `cli/index.ts`]** → Es el costo principal y es permanente. Se acota con D2 y D3, `rerere`, y una sección en `FORK.md` que dice cómo resolver cada uno. Si upstream construye funciones nuevas sobre los stores, el fork tendrá que decidir caso por caso.
- **[Una corrección de upstream en `store/git.ts`, `store/errors.ts` o `expandUserPath` se pierde sin aviso, porque la ruta está eliminada]** → `FORK.md` indica revisar `git diff` de esos tres archivos en cada sync y llevar el arreglo a `src/core/fork/`.
- **[Un equipo que usa `store:` queda detenido al actualizar]** → El error nombra el archivo y las dos salidas, y la guía `docs-lab/help/move-off-stores.md` las explica paso a paso. Volver a 7.2.0 funciona, porque no se toca nada de la máquina.
- **[Skills de 7.2.0 con la CLI nueva siguen nombrando `--store`]** → Solo lo pasan si el usuario nombra un store. El error es explícito, y `specagile update` trae los skills nuevos.
- **[Skills nuevos con una CLI 7.2.0 en un repo con `store:`]** → El chequeo del proyecto sigue resolviendo el store por la declaración, así que el flujo funciona.
- **[Con stores registrados y sin raíz, `new change` pasa a crear la raíz en la carpeta actual en vez de fallar]** → Es lo que ya le pasa a quien no tiene stores. Los skills comprueban el proyecto antes de escribir.
- **[Quitar `recovery` y `members` rompe a quien lea ese JSON]** → Se anuncia como cambio incompatible en el changelog.

## Migration Plan

1. Implementar en el orden de tasks.md. Los skills sin stores van antes que la CLI: funcionan igual con la CLI actual, y cada grupo deja la suite en verde.
2. Publicar como 8.0.0 (lo hace el mantenedor), con el tag en un commit cuyo `skills/` coincida con el paquete.
3. Quien usa un store elige una salida de la guía: usar el repositorio del store como metarepo, clonando dentro los repos de código; o mover `specs/` y `changes/` al repo de código y quitar `store:`.
4. Para volver atrás, instalar `specagile@7.2.0`: el registro, los stores y los bindings siguen en su lugar. En el fork, revertir los commits y quitar las entradas de `FORK_REMOVED_PATHS`.
