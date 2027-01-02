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

## Risks / Trade-offs

- [El agente puede no encontrar los comandos del proyecto] → Los busca en sus instrucciones. Si no acierta, el proyecto añade una regla con los comandos en `specagile/config.yaml`.
- [Un cambio de código puede romper un `@regression` de otro `.feature` y verse solo en la pull request] → Es el costo de no repetir la regresión. Para los cambios amplios queda la opción local.
- [El agente puede equivocarse sobre lo que ejecuta el CI] → La tarea tiene que decir que la regresión queda para el CI, así que el supuesto se ve al revisar `tasks.md`.
