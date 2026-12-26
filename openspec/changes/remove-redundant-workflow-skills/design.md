# Design

## Context

Motivación y alcance: proposal.md. Lo que condiciona el enfoque:

- **Las listas de nombres también deciden qué se borra.** `SKILL_NAME_BY_WORKFLOW` (`src/core/fork/identity.ts`) alimenta `OPENSPEC_SKILL_NAMES`, que recorren la instalación compartida (`shared-skill-install.ts`), la global (`global-skills.ts`) y la detección de herramientas (`tool-detection.ts`). Si los cinco nombres solo se sacan de la tabla, un `sa-new-change` ya instalado deja de existir para la CLI: queda en el proyecto para siempre, y un proyecto que solo tenga ese skill deja de reconocerse como configurado.
- **Las plantillas de upstream no se editan** (AGENTS.md), y las de estos cinco workflows tienen otro uso. `former-skills.ts` compara cada `openspec-*` con lo que genera la plantilla para saber si está sin editar, y `command-reconcile.ts` hace lo mismo con los archivos `/opsx:*`, a partir de `COMMAND_IDS` y `getCommandTemplates()`.
- **Los comandos de chat ya no se generan.** Desde OpenSpec 2.0 solo se instalan skills. En el código, "eliminar `/opsx:new`" no es dejar de escribir un archivo, sino seguir borrando el que dejó la 1.x.
- **`installGlobalSkills` falla con un nombre que no tiene plantilla.** Pasa `released.get(name)!` a `globalSkillChanges`, que llama a `released.keys()`. Comprobado en 8.0.1 con `sa-verify` en `~/.agents/skills/`: `TypeError: Cannot read properties of undefined (reading 'keys')`. Los cinco retirados entrarían por el mismo camino.
- **No se deduce ningún perfil** (`computeProfileMigration` devuelve `null` en el fork). Un perfil `custom` con workflows retirados existe solo si el usuario lo eligió.

## Goals / Non-Goals

**Goals:**
- Una sola lista explícita de workflows retirados, de la que lean la instalación, la limpieza, el perfil y los avisos.
- Que ningún skill retirado quede instalado sin que la CLI lo reconozca.
- Cambios chicos en archivos de upstream, y una falla visible si un sync vuelve a sumar un workflow retirado.

**Non-Goals:**
- Un mecanismo general para retirar workflows, o un perfil nuevo.
- Conservar copias de los skills retirados que el usuario editó en un proyecto. Hoy ningún skill de SpecAgile lo hace al dejar de estar en el perfil.
- Borrar las plantillas de los cinco workflows, sus nombres `openspec-*` o `COMMAND_IDS`.
- Editar `docs/` (salvo el diagrama propio del fork), `README_OLD.md` o las specs heredadas de upstream.

## Decisions

### D1. Los ids salen de las listas de workflows vigentes

`new`, `continue`, `ff`, `bulk-archive` y `onboard` salen de `ALL_WORKFLOWS`, `SKILL_NAME_BY_WORKFLOW`, `getSkillTemplatesWithStoreText()`, `WORKFLOW_PROMPT_META` y `ONBOARDING_COMMANDS`. `CORE_WORKFLOWS` no cambia y pasa a tener los mismos ids que `ALL_WORKFLOWS`.

`WorkflowId` se deriva de `ALL_WORKFLOWS`, así que el compilador señala cada lugar que todavía usa uno de los cinco. Los conteos pasan de 16 a 11 plantillas en `getSkillTemplates()`; el perfil `core` sigue instalando 11 skills (diez workflows y el router).

*Alternativa descartada*: marcarlos como ocultos y filtrarlos en el selector, el router y la documentación. Serían varios filtros en lugar de una lista más corta, y `npx skills add` los seguiría ofreciendo.

### D2. Los retirados quedan en una lista propia

En `identity.ts`, junto a las demás tablas de nombres:

```ts
export const RETIRED_SKILL_NAME_BY_WORKFLOW = {
  new: 'sa-new-change',
  continue: 'sa-continue-change',
  ff: 'sa-ff-change',
  'bulk-archive': 'sa-bulk-archive-change',
  onboard: 'sa-onboard',
} as const;
```

De ahí salen `RetiredWorkflowId`, `RETIRED_SKILL_NAMES` y `MANAGED_SKILL_NAMES` (vigentes y retirados). `KNOWN_SKILL_NAMES` incluye los tres grupos: vigentes, retirados y anteriores. `FORMER_SKILL_NAME_BY_WORKFLOW` conserva sus catorce entradas, con la clave ampliada a `SkillWorkflowId | RetiredWorkflowId`, y la traducción de texto (`SKILL_NAME_BY_FORMER`) sigue cubriendo los cinco.

El comportamiento va en un módulo nuevo del fork, `src/core/fork/retired-workflows.ts`, como `removed-stores.ts` para los stores: el filtro de ids (D5), el texto de los avisos (D6) y la tabla de textos de los skills (D8).

Nunca se busca por prefijo: `sa-new-change-log` o `sa-onboarding`, si son del usuario, no se tocan.

### D3. Un skill retirado se trata como el de un workflow fuera del perfil

`OPENSPEC_SKILL_NAMES` toma su valor de `MANAGED_SKILL_NAMES`. Los recorridos que ya existen no cambian: como ningún perfil pide un retirado, la instalación compartida quita la carpeta y los enlaces, la global lo suma a `removedSkills`, y la detección reconoce una herramienta que solo tenga uno de ellos.

Lo que sí cambia:

| Archivo | Cambio |
|---|---|
| `profile-sync-drift.ts` | El recorrido de "workflows deseleccionados" suma los retirados. Sin eso, `update` diría que todo está al día en una herramienta sin carpeta propia, como Codex |
| `migration.ts` | `migrateSkillDirs` suma los retirados y sus nombres anteriores, para las raíces viejas de cada herramienta (`.kimi/`, `.agent/`, …) |
| `released-output-sweep.ts` | Las rutas administradas siguen incluyendo las de los retirados, así el barrido no las toma por restos de otra versión |
| `tool-detection.ts` | `fullyConfigured` cuenta solo los skills vigentes |
| `shared-skill-install.ts` | El resultado suma los nombres quitados, además de la cantidad, para que `init` y `update` puedan nombrarlos |

En un proyecto, un skill retirado con cambios del usuario se quita como cualquier otro que sale del perfil. En las carpetas globales rige la confirmación que ya existe (D4).

*Alternativa descartada*: reconocer cada texto publicado con huellas, como `former-skills.ts` hace con `sa-verify`, y conservar los editados. Protegería una edición que `update` ya reemplazaría aunque el workflow siguiera existiendo, a cambio de otra lista de huellas y otro script para mantenerla.

### D4. Un nombre sin plantilla no rompe la instalación global

`installGlobalSkills` pasa `released.get(name) ?? new Map()`. Sin texto publicado contra el cual comparar, `globalSkillChanges` clasifica así, sin más cambios:

- La carpeta coincide con el hash que registró la instalación: `clean`, se quita sin preguntar.
- No coincide, o no hay registro: `unknown`, pide confirmación o `--force`.
- Es un enlace a la copia compartida: `clean`.

Corrige también el caso de `sa-verify`, que ya falla en 8.0.1. Es la misma línea, así que va en este change.

### D5. El perfil ignora los retirados sin reescribir la configuración

`getProfileWorkflows('custom', ids)` descarta los ids retirados antes de resolver dependencias. `bulk-archive` deja de sumar `sync`, que ahora depende solo de `archive`. Todos los que resuelven un perfil pasan por esa función: `init`, `update`, el refresco global y el selector.

Si la lista guardada no está vacía y solo tenía retirados, devuelve `CORE_WORKFLOWS`. Una lista vacía sigue sin instalar nada: esa sí es una elección del usuario.

`init` y `update` no tocan `config.json`, como hoy con los perfiles `custom`. Lo limpia el usuario al confirmar una selección en `specagile config profile`: el selector compara también contra los ids guardados sin filtrar, para que confirmar sin cambios guarde la lista vigente y muestre `removed new`.

*Alternativas descartadas*:
- Migrar `config.json` en `update`. Cambiaría una preferencia del usuario sin pedirla, y una versión anterior de SpecAgile en la misma máquina la perdería.
- Que un perfil solo con retirados no instale nada. `update` borraría todos los skills del proyecto, el router incluido, a alguien que nunca pidió quedarse sin ninguno.

### D6. Avisos

`retired-workflows.ts` tiene, por workflow, qué usar en su lugar:

| Workflow | Alternativa que nombra el aviso |
|---|---|
| `new` | `sa-specify` o `sa-propose` |
| `continue` | `sa-specify`, `sa-plan` y `sa-tasks` |
| `ff` | `sa-propose` |
| `bulk-archive` | `sa-archive`, una vez por change |
| `onboard` | `specagile`, el router |

Dos avisos salen de ahí, en inglés como el resto de la CLI:

- **Perfil** (`init`, `update` y `update --dry-run`): nombra los ids retirados del perfil guardado con su alternativa, y sugiere `specagile config profile` para quitarlos. En la simulación es una nota del plan con código propio (`retired-workflows`, en `update-plan.ts`).
- **Skills quitados** (proyecto y global): "Removed N skills SpecAgile no longer includes: …". `describeRemovedSkills` separa los retirados de los que el perfil excluye, porque hoy sugiere volver a agregarlos con `config profile`, y con estos no se puede.

`formatFormerSkillMigration` dice "replaced by sa-*" de todo lo que quita. Los `openspec-*` de workflows retirados van en una línea aparte, sin esa frase, y lo mismo el aviso de los que se conservan.

### D7. Las plantillas y tablas de OpenSpec se quedan

Siguen en su lugar, sin cambios: `new-change.ts`, `continue-change.ts`, `ff-change.ts`, `bulk-archive-change.ts` y `onboard.ts`; `getCommandTemplates()`; `COMMAND_IDS`; `COMMAND_TO_SKILL_NAME`; y `TRIGGER_VERBS`.

`FORMER_TEMPLATE_BY_WORKFLOW` (`former-skills.ts`), que hoy solo tiene `verify`, suma las cinco plantillas. Sin eso, un `openspec-new-change` sin editar de OpenSpec 2.1 a 2.4.1 pasaría a verse como editado y se conservaría.

`COMMAND_IDS` es la lista de comandos que OpenSpec pudo haber escrito. Sacar `new` de ahí dejaría los archivos `/opsx:new` donde están, lo contrario de lo que se busca.

*Alternativa descartada*: borrar las plantillas y sumarlas a `FORK_REMOVED_PATHS`. Habría que reemplazar la comparación por huellas de cada versión de OpenSpec y cada herramienta, y `COMMAND_IDS` perdería el texto con el que reconoce los archivos.

### D8. El texto generado deja de nombrar los retirados

- **Router**: `ROUTER_TEXT_REPLACEMENTS` (`router-fork.ts`) suma cinco entradas que cambian cada fila por nada. Un texto que falta ya hace fallar la generación.
- **`sa-update-change` y `sa-sync-specs`**: tres frases en prosa hablan de "the continue workflow" y de "bulk archive". Una tabla de textos exactos en `retired-workflows.ts` las reescribe sin nombrar un workflow. Se aplica en `getSkillTemplates()`, junto con la que quita los stores, y no en `getSkillTemplatesWithStoreText()`: `former-skills.ts` necesita el texto tal como lo escribe OpenSpec.
- **`onboard`** era el único que usaba `PRODUCT_TEXT_REPLACEMENTS` (el saludo "Welcome to OpenSpec!") y una entrada de `STORE_TEXT_REPLACEMENTS`. Se quitan la tabla, `applyProductText` y esa entrada, porque `test/fork/no-stores.test.ts` exige que cada una aparezca en alguna plantilla vigente.
- **Sugerencia final de `init`**: la rama de un perfil sin `propose` que sugería `/opsx:new` pasa a sugerir `/opsx:specify`, que se muestra como `/sa-specify`.

### D9. Los prompts globales de Codex apuntan a su reemplazo

`LEGACY_GLOBAL_CODEX_WORKFLOWS` dice qué workflow tiene que estar instalado para poder borrar cada prompt de `~/.codex/prompts/`. Los cinco retirados apuntan a uno vigente: `opsx-new.md`, `opsx-continue.md`, `opsx-ff.md` y `opsx-onboard.md` a `propose`, y `opsx-bulk-archive.md` a `archive`.

La misma tabla decide qué instalar en Codex cuando un proyecto solo tenía prompts, así que quien usaba `opsx-new.md` recibe `sa-propose`. No hace falta lógica nueva en `init` ni en `update`.

*Alternativa descartada*: una lista vacía. Con `every` sobre una lista vacía, los prompts se borrarían aunque Codex no tuviera ningún skill de SpecAgile.

### D10. Guardas para los syncs

`test/fork/retired-workflows.test.ts` falla y nombra el workflow si alguno de los cinco aparece en `ALL_WORKFLOWS`, en `getSkillTemplates()`, como carpeta en `skills/`, o si un skill generado o un archivo de `skills/` lo menciona por su nombre `sa-*`, `openspec-*` o `/opsx:*`. También comprueba que cada entrada de las tablas de D8 siga en el texto de upstream.

El compilador ayuda: si un merge devuelve `new` a `ALL_WORKFLOWS`, `SKILL_NAME_BY_WORKFLOW` queda incompleto y la compilación falla.

`FORK.md` suma la sección "Workflows removed by this fork": qué se quitó, qué se conserva y por qué, qué hacer con un conflicto en cada lista y cómo volver atrás.

### D11. Plataformas

Las rutas se arman con `path.join`, a partir de los recorridos que ya existen. Diferencias que hay que probar:

- **Windows**: los skills de cada herramienta son copias, no enlaces. Se quitan la compartida y la copia. Los archivos `/opsx:*` pueden tener CRLF, y la comparación ya lo normaliza.
- **macOS y Linux**: son enlaces relativos. Se quita el enlace, sin seguirlo.
- **Carpetas globales**: `os.homedir()` y las rutas que da el paquete `skills` para cada herramienta.

## Risks / Trade-offs

- [Alguien pierde un `sa-ff-change` que había editado en su proyecto] → La salida lo nombra, `update --dry-run` lo muestra antes, y las notas de la versión dicen que se copie con otro nombre antes de actualizar. En las carpetas globales se pide confirmación.
- [Un `update` sin terminal se detiene por un skill global retirado que está editado] → Es la regla actual para cualquier skill global. El error nombra los archivos y menciona `--force`.
- [Conflictos en cada sync en las listas que pierden líneas] → Son cinco listas y el fork ya edita todas. `FORK.md` dice qué lado conservar, y la compilación o la guarda avisan si se elige mal.
- [Los tests de upstream usan los cinco workflows como ejemplo de workflow opcional] → Se cambian por otro vigente. Con `ALL_WORKFLOWS` igual a `CORE_WORKFLOWS`, ese caso pasa a ser un perfil `custom` que deja uno afuera.
- [Se pierde la planificación artefacto por artefacto con un esquema propio] → `sa-propose` funciona con cualquier esquema, y `specagile status` e `instructions` siguen dando el siguiente artefacto.

## Migration Plan

1. Quien usa el perfil `core` corre `specagile update` como siempre. No pierde skills.
2. Quien usa un perfil `custom` con alguno de los cinco corre `specagile update` en cada proyecto: se quitan, y una nota dice qué usar. `specagile config profile` limpia el perfil guardado.
3. Quien instaló los skills con `npx skills add` corre `specagile update`, o los quita con `npx skills remove`.

Volver atrás: instalar SpecAgile 8 y correr `specagile update`. Como la configuración no se reescribe, el perfil `custom` vuelve a instalar los cinco, salvo que se haya guardado de nuevo con el selector. En el repositorio alcanza con revertir los commits del change y regenerar `skills/`.
