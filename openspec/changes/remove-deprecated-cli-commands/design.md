# Design

## Context

Motivación, alcance y diferencias con los reemplazos: proposal.md. Lo que condiciona el enfoque:

- **`show` usa las clases de los comandos retirados.** `ShowCommand` llama a `ChangeCommand.show()` (`src/commands/change.ts`) y a `SpecCommand.show()` (`src/commands/spec.ts`) con la raíz ya resuelta. Los archivos se quedan; sobra lo que solo llamaban `change` y `spec`.
- **El título de una spec es su identificador.** `MarkdownParser.parseSpec(name)` devuelve en `name` el nombre que recibe, y `spec list` le pasa el id. Comprobado en 8.0.1: una spec con el encabezado `# Authentication and sessions` sale como `auth: auth [requirements 1]`.
- **Ya hay un precedente.** `specagile store` está registrado, oculto, y explica qué hacer (`src/core/fork/removed-stores.ts`). Sin ese registro, Commander responde `error: unknown command 'store'`, sin ayuda.
- **`src/cli/index.ts` se carga en cada ejecución.** `test/cli-e2e/startup-modules.test.ts` falla si define un comando importando su implementación.
- **Upstream sigue tocando este código.** En el último año, tres commits cambiaron `ChangeCommand.list()` y seis `ChangeCommand.validate()`.

## Goals / Non-Goals

**Goals:**
- Una sola tabla con los comandos retirados y su reemplazo, de la que salen el registro, los mensajes y las guardas.
- Que ningún mensaje de la CLI recomiende un comando que no existe.
- Una falla visible si un sync los vuelve a sumar.

**Non-Goals:**
- Traducir y ejecutar el comando vigente en lugar del retirado. El JSON y los códigos de salida cambian, y un script fallaría más adelante sin decir por qué.
- Cambiar la salida de `list`, `show` o `validate`, o sumarles opciones.
- Que `show --type change` sin nombre saltee la pregunta del tipo.
- Retirar otros comandos, u opciones obsoletas como `--requirements-only`.

## Decisions

### D1. Los comandos quedan registrados, ocultos, y explican su reemplazo

Un módulo nuevo del fork, `src/core/fork/removed-commands.ts`, tiene la tabla y arma el error. Como `removed-stores.ts`, no importa nada en tiempo de ejecución.

| Comando | Reemplazo que nombra |
|---|---|
| `experimental` | `specagile init --tools <ids>` |
| `change list` | `specagile list`, y `specagile show <name> --type change --json` para el título y la cantidad de deltas |
| `change show` | `specagile show <name> --type change` |
| `change validate` | `specagile validate <name> --type change` |
| `spec list` | `specagile list --specs` |
| `spec show` | `specagile show <id> --type spec` |
| `spec validate` | `specagile validate <id> --type spec` |
| `change` o `spec`, con otro subcomando o sin ninguno | Los tres de su grupo |

El subcomando es el primer argumento que no empieza con `-`, buscado por nombre exacto en la tabla. El mensaje usa `<name>` e `<id>`, no lo que escribió el usuario: repetir sus argumentos obligaría a traducir opciones y a escapar comillas para cada shell.

`src/cli/index.ts` registra los tres nombres en un bucle, igual que `store`: `<nombre> [args...]`, oculto, con `allowUnknownOption(true)` y `helpOption(false)`. La acción pasa el problema a `failWithError`, con `isJsonRun(command)`, que ya produce la forma en texto (`Error:` y `Fix:`) y en JSON. El código es `command_removed`.

`CLI_SUBCOMMANDS` (`identity.ts`) no cambia: los tres siguen registrados, y la lista sirve para traducir texto de upstream.

*Alternativa descartada*: borrar el registro y dejar `unknown command`. Es menos código, pero quien tiene un script roto no sabe qué usar, y son siete comandos que venían avisando su reemplazo.

### D2. El código sin uso se borra

| Archivo | Se borra | Se queda |
|---|---|---|
| `src/cli/commands/spec.ts` | Todo | |
| `src/cli/index.ts` | `experimental`, el grupo `change`, `failChangeCommand` y `registerSpecCommand` | `new change` |
| `src/commands/change.ts` | `list()`, `validate()`, `printNextSteps()`, `isDefinitelyMissing()` y los imports que solo usaban | `show()` y lo de `--diff`, `extractTitle()` |
| `src/commands/spec.ts` | `specShowCommand`, `specListCommand`, `specValidateCommand` y los imports que solo usaban | `SpecCommand` |
| `src/core/completions/command-registry.ts` | Las entradas `change` y `spec` | `new` con su subcomando `change` |

El constructor de `ChangeCommand` y de `SpecCommand` sigue aceptando que falte la raíz. La CLI siempre la pasa, pero los tests de upstream sobre rutas usan la forma corta, y cambiarla agrandaría la diferencia sin beneficio. Se corrigen los comentarios que hablan de los comandos por sustantivo.

*Alternativa descartada*: dejar el código sin uso, como la telemetría. Evitaría conflictos en los syncs, pero esos métodos nombran los comandos retirados en sus mensajes y sus tests seguirían probando algo que nadie puede ejecutar.

### D3. `list` no cambia

`list --specs` no suma `title`, porque repetiría el `id`. `list` no suma el título ni la cantidad de deltas de cada change, que sí son datos: habría que leer la propuesta y los deltas de cada change en un comando que los skills ejecutan todo el tiempo. Con la plantilla incluida, que empieza con `# Proposal`, el título es el nombre del change. Quien los necesite usa `show --type change --json`.

*Alternativa*: sumar `title` a `list --json`. Es un campo más, compatible, y puede agregarse después si alguien lo pide.

### D4. Mensajes que pasan al comando vigente

| Dónde | Hoy | Pasa a |
|---|---|---|
| `show.ts`, nombre ambiguo | `Pass --type change\|spec, or use: specagile change show / specagile spec show` | `Pass --type change\|spec.`, como ya dice el JSON |
| `show.ts`, sin nombre | `specagile change show` y `specagile spec show` | `specagile list` y `specagile list --specs` |
| `validate.ts`, nombre ambiguo | `… or use: specagile change validate / specagile spec validate` | `Pass --type change\|spec.` |
| `change.ts`, sin nombre | `use "specagile change list"` | `use "specagile list"` |
| `validation/constants.ts`, `GUIDE_NO_DELTAS` | `specagile change show <change-id> --json --deltas-only` | `specagile show <change-id> --type change --json --deltas-only` |

### D5. Tests

Los que cubren algo que sigue existiendo se adaptan en su archivo, para que los casos nuevos de upstream se sigan integrando:

- `test/commands/spec.test.ts` pasa a `show --type spec`, `list --specs` y `validate --type spec`. Es el que prueba los filtros del JSON de una spec.
- `test/core/commands/change-command.show-validate.test.ts` pierde los casos de `validate` y `list`. El título escrito por el autor se prueba con `show`.
- Los casos de `experimental` en `test/commands/artifact-workflow.test.ts` pasan a `init --tools`.
- Los casos sueltos de `change validate` y `change show` se borran donde el mismo archivo ya prueba el comando vigente, y se adaptan donde no.

Cinco se borran enteros, porque solo prueban los comandos retirados: `change.interactive-show`, `change.interactive-validate`, `spec.interactive-show` y `spec.interactive-validate` en `test/commands/`, y `test/core/commands/change-command.list.test.ts`. Van a `FORK_REMOVED_PATHS`, junto con `src/cli/commands/spec.ts`, para que un sync no los devuelva.

`test/fork/removed-paths.test.ts` hoy exige que todo lo que sigue a las dos primeras rutas sea de los stores. Las seis nuevas van al final, con su propio caso.

### D6. Guardas para los syncs

`test/fork/removed-commands.test.ts` falla y nombra el comando si:

- `experimental`, `change` o `spec` tienen subcomandos, son visibles o no salen de la tabla de D1;
- `COMMAND_REGISTRY` los tiene en el primer nivel;
- una línea de `src/`, que no sea comentario, o de `skills/` o `schemas/` nombra `specagile` u `openspec` seguido de uno de los siete comandos. La única excepción es `removed-commands.ts`.

Además, Commander no acepta dos comandos con el mismo nombre: si un merge devuelve el registro de upstream, la CLI falla al arrancar con `cannot add command 'change'`.

`FORK.md` suma la sección "Commands removed by this fork": la tabla, qué lado conservar en cada archivo y cómo volver atrás.

### D7. Plataformas

El cambio no arma rutas nuevas. Los reemplazos usan `resolveRootForCommand`, que ya resuelve la raíz en Windows, macOS y Linux. Se prueba desde una subcarpeta, con `path.join` para armar las rutas esperadas. Los mensajes evitan las comillas alrededor de los comandos sugeridos, así se copian igual en PowerShell, cmd y bash.

## Risks / Trade-offs

- [Un script que usa un comando retirado deja de funcionar] → Falla enseguida, con el reemplazo en el error. Las notas de la versión tienen la tabla de diferencias.
- [Un script lee el JSON sin mirar el código de salida] → La salida pasa a ser un objeto con `status`, en lugar de un array o un informe con `valid`, y así no se confunde con un resultado válido.
- [Conflictos en `change.ts` cuando upstream cambia `list()` o `validate()`] → `FORK.md` indica conservar el borrado. También pide revisar si ese cambio hace falta en `src/core/list.ts` o `src/commands/validate.ts`.
- [Las specs heredadas describen comandos que no existen] → Es la convención del fork. `fork-command-set` y `FORK.md` lo dicen.

## Migration Plan

1. Al actualizar a 9.0.0, quien usa un comando retirado lo reemplaza según la tabla de las notas de la versión. No hay archivos que migrar ni hace falta `specagile update`.
2. Quien instaló el autocompletado lo regenera con `specagile completion install`. El script anterior sigue funcionando, pero ofrece `change` y `spec`.

Volver atrás: instalar SpecAgile 8. En el repositorio, revertir los commits del change y sacar las seis rutas de `FORK_REMOVED_PATHS` y de la tabla de `FORK.md`.
