# Design

## Context

Motivación y alcance: proposal.md. Lo que condiciona el enfoque:

- **Las reglas de un preset son texto para el agente.** La CLI las entrega en `specagile instructions <artefacto>`, sin evaluarlas, y añade después las de `specagile/config.yaml` del proyecto (`combineSettings`, en `src/core/presets/settings.ts`).
- **La colección es pública.** La usan proyectos con otros gestores de paquetes y otros nombres de scripts.
- **Una casilla sin marcar mantiene el cambio incompleto.** `specagile instructions apply` solo responde `all_done` cuando no queda ninguna, y de esa respuesta depende la acción `bdd-cucumber-verify-features`.
- **Una ejecución vacía termina con código 0.** Cucumber no falla si la selección no contiene escenarios, y `LSPEC-20` considera bloqueo una ejecución obligatoria que no selecciona nada.

## Goals / Non-Goals

**Goals:**
- Que dos cambios parecidos del mismo proyecto reciban la misma comprobación final.
- No perder cobertura en un proyecto cuyo CI no ejecuta la regresión.

**Non-Goals:**
- Comprobar por código qué comandos contiene `tasks.md`.
- Dar un comando que detecte los `.feature` modificados. Depende de las ramas de cada proyecto, y la guía ya permite pasar varias rutas.
- Cambiar el guardrail. `LSPEC-16` ya define la selección acumulativa, y tocarlo obligaría a cada proyecto a copiarlo otra vez.

## Decisions

### D1. La regla describe la selección, no el comando

La regla dice qué escenarios se ejecutan y pide escribir el comando que documenta el proyecto.

*Alternativa descartada*: nombrar comandos concretos, como `pnpm test:e2e:changed`. Obligaría a cada proyecto a tener esos scripts con esos nombres. Un proyecto que quiera fijarlos puede añadir su propia regla en `specagile/config.yaml`.

### D2. Los `.feature` del cambio se ejecutan completos

Se ejecutan todos los E2E de esos archivos, también los `@regression`. Así hay un resultado para cada escenario E2E del delta, que es lo que `archive-bdd.mjs` exige antes de archivar. La selección sanity cubre el resto de la suite en sus flujos principales.

*Alternativa descartada*: smoke en lugar de sanity. Es más rápida, pero en el resto de la suite deja fuera las variantes.

### D3. La regresión local opcional va en una viñeta sin casilla

La CLI no cuenta como tarea una línea sin casilla, así que el cambio puede completarse sin ejecutarla.

*Alternativa descartada*: una casilla marcada como opcional. Quien no la ejecute tendría que marcarla igualmente, o el cambio no llegaría a la verificación final.

### D4. La implementación y la verificación se refieren a los E2E del cambio

`operations.apply.guidance` y el paso 2 de `bdd-cucumber-verify-features` hablaban de ejecutar «los E2E» y «los archivos con E2E», que puede leerse como la suite entera. Se precisan para que no contradigan la regla de las tareas.

### D5. La guía suma `test:e2e:sanity` sobre `test:e2e`

Quien sigue la guía tiene hoy un script para la suite completa y otro por ruta, pero ninguno para la selección que pide la regla. El nuevo script llama a `test:e2e` y le pasa otra expresión de etiquetas. Cucumber.js combina las dos con `and`, así que las exclusiones de nivel siguen escritas una sola vez.

Las comillas atraviesan varios `npm run` y cada plataforma las trata a su manera. Se comprueba ejecutando el script en un proyecto temporal con Cucumber.js, en Windows y en Linux, como se hizo con los demás comandos de la guía.

## Verificación

Hecha el 2027-01-02, con la CLI de la rama.

**Pruebas**: 43 de 43 en `test/fork/bdd-cucumber*.test.ts` y `test/fork/fork-docs.test.ts`, en Windows 11 con Node.js 26.13.0. Antes de editar el preset, la prueba de la política fallaba porque faltaban las reglas.

**Comandos de la guía** (tarea 3.1): Cucumber.js 13.3.0, en un proyecto temporal con los scripts y el `cucumber.json` extraídos de `presets/README.md`. Tiene dos `.feature`, cada uno con un `@smoke`, un `@sanity` y un `@regression`. `checkout.feature` suma un `@api`, y `search.feature`, un `@manual @sanity` y un `@sanity @wip`. Los resultados son los mismos en Windows desde PowerShell (Node.js 26.13.0) y en Linux (imagen `node:22`, Node.js 22.23.5).

| Comando | Escenarios ejecutados |
|---|---|
| `npm run test:e2e:sanity` | `@smoke` y `@sanity` de los dos archivos |
| `npm run test:e2e:single -- <checkout>` | Los tres E2E de `checkout.feature` |
| `npm run test:e2e:single -- <checkout> <search>` | Los seis E2E |
| `npm run test:e2e` | Los seis E2E |

Ninguno ejecutó el `@api`, el `@manual` ni el `@wip`.

**Tareas** (tarea 3.2): cuatro cambios en dos proyectos temporales con el preset enlazado por ruta. Uno ejecuta la regresión en cada pull request y el otro solo la descubre con `--dry-run`. Los cuatro aprueban `specagile validate --strict`.

| Escenario | E2E en la tarea final |
|---|---|
| Cambio con E2E | El `.feature` del cambio y sanity. La regresión queda para el CI |
| Cambio sin E2E modificados | Solo sanity. La regresión queda para el CI |
| CI sin regresión | El `.feature` del cambio, sanity y la regresión |
| Regresión local opcional | Como el primero, más una viñeta con su motivo. Con las demás tareas marcadas, `instructions apply` responde `all_done`. Con esa viñeta como casilla sin marcar, responde `ready` |

Los `tasks.md` los escribió el mismo agente que redactó la regla, a partir de lo que devuelve la CLI. Muestran que la regla se puede cumplir en los cuatro casos. Falta verla seguida por un agente que no la conoce, en el próximo cambio de un proyecto real.

## Risks / Trade-offs

- [Si el CI no ejecuta la regresión, la regresión local repite las otras dos ejecuciones] → Se acepta: las dos cortas fallan antes, y el caso desaparece al añadir la regresión al CI.
- [El agente puede no encontrar los comandos del proyecto] → Los busca en sus instrucciones. Si no acierta, el proyecto añade una regla con los comandos en `specagile/config.yaml`.
- [Un cambio de código puede romper un `@regression` de otro `.feature` y verse solo en la pull request] → Es el costo de no repetir la regresión. Para los cambios amplios queda la opción local.
- [El agente puede equivocarse sobre lo que ejecuta el CI] → La tarea tiene que decir que la regresión queda para el CI, así que el supuesto se ve al revisar `tasks.md`.
