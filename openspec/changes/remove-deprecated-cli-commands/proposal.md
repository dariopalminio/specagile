# Proposal

## Why

La CLI todavía ofrece `specagile experimental` y los grupos `specagile change` y `specagile spec`, que ya marca como obsoletos. Los skills no los usan y todos tienen reemplazo. Mantenerlos confunde: los dos grupos buscan solo en la carpeta actual, así que desde una subcarpeta responden "No items found" donde `specagile list` encuentra los changes, y varios mensajes de la CLI los siguen recomendando.

La próxima versión mayor (9.0.0) ya trae cambios incompatibles, así que es el momento de retirarlos.

## What Changes

- **BREAKING**: se retiran siete comandos:

  | Comando retirado | Qué usar |
  |---|---|
  | `specagile experimental` | `specagile init` (`--tool <id>` pasa a ser `--tools <id>`) |
  | `specagile change list` | `specagile list` |
  | `specagile change show <nombre>` | `specagile show <nombre> --type change` |
  | `specagile change validate <nombre>` | `specagile validate <nombre> --type change` |
  | `specagile spec list` | `specagile list --specs` |
  | `specagile spec show <id>` | `specagile show <id> --type spec` |
  | `specagile spec validate <id>` | `specagile validate <id> --type spec` |

- Quien ejecuta uno de ellos recibe un error que dice qué usar en su lugar, como ya pasa con `specagile store`. No lee ni escribe nada, y termina con un código distinto de cero.
- La ayuda y el autocompletado de shell dejan de ofrecerlos.
- Los mensajes de `show` y `validate` que recomendaban un comando retirado pasan a recomendar el vigente.

### Qué cambia para un script

El reemplazo no siempre responde igual. Estas diferencias se comprobaron en 8.0.1 y van en las notas de la versión:

| Tema | Comando retirado | Reemplazo |
|---|---|---|
| Carpeta | Solo la actual | La raíz del proyecto más cercana, hacia arriba |
| Fuera de un proyecto | Las listas dicen "No items found" y terminan con 0 | Error, y termina con 1 |
| JSON de las listas | Un array | Un objeto con `changes` o `specs`, y `root` |
| Changes en la lista | `id`, `title`, `deltaCount`, `taskStatus`, ordenados por nombre | `name`, `completedTasks`, `totalTasks`, `lastModified`, `status`, los más recientes primero (`--sort name` ordena por nombre) |
| JSON de `validate` | El informe directo (`valid`, `issues`) | El informe en `items[0]`, con `summary` y `root` |
| `change validate --json` con errores | Termina con 0 | Termina con 1 |
| `show` sin nombre, en una terminal | Lista los changes, o las specs | Pregunta primero si es un change o una spec |

### Qué no cambia

- **`specagile list --specs` no suma el título.** `spec list` lo muestra, pero siempre es igual al identificador: la CLI no lee el encabezado de la spec. No se pierde ningún dato.
- **`specagile list` tampoco suma el título ni la cantidad de deltas de cada change.** Esos sí son datos propios de `change list`. Se obtienen por change, con `specagile show <nombre> --type change --json`.
- **`specagile new change`** se queda: el flujo corto y el largo lo usan para crear el change.
- **`view`, `templates`, `feedback` y `workset`** se quedan. El router recomienda los tres primeros, y `workset` abre varios repositorios juntos.
- **Los skills.** Ninguno invoca los comandos retirados, tampoco los publicados desde 6.0.0. No hace falta actualizar los proyectos.

## Capabilities

### New Capabilities

- `fork-command-set`: qué comandos de la CLI de OpenSpec no ofrece SpecAgile, qué responde al ejecutarlos, qué usar en su lugar y qué comandos nombran sus mensajes. Reemplaza lo que dicen de ellos las specs heredadas de upstream.

### Modified Capabilities

Ninguna. Las specs heredadas que describen estos comandos (`cli-change`, `cli-spec`, `cli-init`, `cli-show`, `cli-validate` y `openspec-conventions`) quedan como están, igual que en los changes anteriores del fork: editarlas daría conflictos en cada sincronización. `fork-command-set` rige para SpecAgile.

## Impact

- **CLI**: `src/cli/index.ts`, `src/cli/commands/spec.ts` (se borra) y `src/core/completions/command-registry.ts`.
- **Código sin uso**: las partes de `src/commands/change.ts` y `src/commands/spec.ts` que solo servían a los comandos retirados. `show` sigue usando el resto.
- **Mensajes**: `src/commands/show.ts`, `src/commands/validate.ts`, `src/commands/change.ts` y `src/core/validation/constants.ts`.
- **Tests**: los que ejecutan los comandos retirados pasan a los vigentes, o se borran si ya no prueban nada.
- **Documentación**: `docs-lab/reference/cli.md`, `CHANGELOG.md`, `FORK.md` y `AGENTS.md`. Las notas de 9.0.0 suman la entrada de estos comandos, y `FORK.md` deja de decir que los comandos de la CLI quedan como en upstream.
- **Sincronización con upstream**: OpenSpec conserva estos comandos, así que sus cambios sobre ellos pueden dar conflictos.
- **Sin verificar**: si alguien usa estos comandos en scripts fuera de este repositorio.
- **Versión**: es para 9.0.0, junto con `remove-redundant-workflow-skills`. Publicarla lo hace el mantenedor.
