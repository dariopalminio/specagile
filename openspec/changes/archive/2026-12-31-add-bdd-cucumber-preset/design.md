# Design

## Context

Motivación, alcance y discrepancias: proposal.md. Lo que condiciona el enfoque:

- **El código ya existe.** D1 a D6 describen decisiones tomadas durante la implementación. Sus razones se reconstruyeron a partir del código, la guía y los mensajes de los commits, porque no se registraron en su momento. D7 a D9 son de este cambio.
- **Las specs salen de la guía y del guardrail, no de los scripts.** Así el contraste puede encontrar diferencias. Las que aparecieron están en la tabla de proposal.md.
- **`specagile archive` no conoce los `.feature`.** Sin `--skip-specs`, crearía el `spec.md` permanente que el preset evita.
- **Los presets son datos.** Pueden aportar contexto, reglas, guías y acciones, pero no código. Lo que haya que ejecutar vive en el proyecto.
- **Vitest solo incluye `test/**/*.test.ts`** y ningún workflow de la CI llama a `node --test`.

## Goals / Non-Goals

**Goals:**
- Que la CI proteja lo que hoy solo se comprobó a mano, con la CLI de la rama.
- Dejar escrito qué se verificó, cómo, y qué falta.

**Non-Goals:**
- Reconstruir un RED anterior a la implementación. No quedó evidencia de él.
- Rediseñar el preset o los scripts. Solo se corrigen las discrepancias de proposal.md.
- Comprobar por código la equivalencia semántica entre un delta y su `.feature`. La determina quien revisa.
- Incluir el preset en el paquete npm o sumar comandos a la CLI.
- Admitir en el script de archivo los cambios sin deltas (D9).

## Decisions

### D1. Una colección en la raíz del repositorio

`presets/bdd-cucumber.yaml` usa el esquema `spec-driven` y la raíz del repositorio es la colección. Se enlaza con el mecanismo de upstream, sin tocar `src/`.

La colección incluye `schemas/spec-driven`, y un preset prefiere el esquema de su colección al integrado en la CLI. Por eso un proyecto que lo enlaza por URL usa el `spec-driven` del commit fijado, hasta que ejecuta `specagile preset update`.

*Alternativa descartada*: un esquema propio. Los artefactos son los mismos que en `spec-driven`; cambian las reglas y lo que ocurre al implementar y archivar.

### D2. Tres acciones automáticas alrededor del flujo

| Momento | Acción | Qué evita |
|---|---|---|
| `change.apply.before` | `bdd-cucumber-prepare-features` | Implementar sin una prueba que falle por el motivo esperado |
| `change.apply.completed` | `bdd-cucumber-verify-features` | Dar por terminado un cambio con escenarios sin ejecutar |
| `change.archive.before` | `bdd-cucumber-check-absorbed` | Perder un requisito al dejar de usar el delta |

Son instrucciones para el agente. Lo que puede comprobarse sin criterio humano está en los scripts.

### D3. Dos scripts sin dependencias, copiados al proyecto

`check-living-spec.mjs` revisa la estructura y `archive-bdd.mjs` protege el archivo. Usan solo módulos de Node.js, para que un proyecto de cualquier lenguaje los ejecute sin instalar nada. El segundo importa al primero, así que se copian juntos.

El primero reconoce Gherkin en inglés con un lector propio, limitado a lo que necesitan las reglas `LSPEC-01`, `LSPEC-03` a `LSPEC-07` y `LSPEC-38` a `LSPEC-40`.

*Alternativa descartada*: el analizador oficial de Gherkin. Es más completo, pero obliga a instalar un paquete también en proyectos que solo tienen una API.

### D4. La evidencia es un archivo del cambio, atado a su contenido

`bdd-evidence.json` guarda la huella SHA-256 de cada delta y `.feature` afectado. Si uno cambia, el informe deja de valer. El script regenera el informe esperado y lo compara con el guardado: solo admite cambios en `reviewed`, `result` y `evidence`.

El script comprueba que haya una referencia, no que sea cierta. Las huellas no cubren el código ni el entorno. La guía lo dice y pide actualizar los resultados en ese caso.

### D5. Se archiva con `--skip-specs`

El script termina en `specagile archive <change> --skip-specs -y`. No sincroniza el delta, porque el `.feature` ya lo contiene. `-y` hace falta porque el script no es interactivo.

`sa-archive` no llama a la CLI para archivar: ofrece "Sync now (recommended)" y mueve la carpeta. La guía de la operación (`operations.archive.guidance`) es opcional para el skill, pero las instrucciones de una acción del ciclo de vida no. Por eso es la acción `bdd-cucumber-check-absorbed` la que sustituye esos dos pasos por el script. No se toca el skill, que es de upstream y sirve también a los proyectos sin el preset.

### D6. La jerarquía canónica es obligatoria para todo el árbol

Un `.feature` fuera de `specs/features/<dominio>/<capacidad>/` bloquea el archivo de cualquier cambio, no solo del que lo toca. Con una única convención, la ruta del delta determina la del `.feature` y no hace falta un mapa.

El costo es que un proyecto con `.feature` anteriores tiene que migrarlos primero. El preset pide proponerlo como un cambio previo si excede el alcance.

### D7. Las pruebas del archivo y del preset pasan a Vitest y usan la CLI de la rama

`scripts/bdd-cucumber/archive-bdd.test.mjs` pasa a `test/fork/bdd-cucumber-archive.test.ts`, y una prueba nueva, `test/fork/bdd-cucumber-preset.test.ts`, enlaza el preset real.

El script ejecuta `specagile` desde el PATH. En la CI no está, y en la máquina del mantenedor es la versión instalada, no la de la rama. La prueba crea un ejecutable temporal que llama a `bin/specagile.js` del repositorio, con su `.cmd` para Windows, y lo antepone con `withPrependedPathEnv` (`test/helpers/path-env.ts`). `test/helpers/fake-tool.ts` ya usa la misma forma.

*Alternativa descartada*: sumar un paso con `node --test` a la CI. Obliga a instalar `specagile` en cada runner y a mantener dos formas de correr pruebas.

### D8. Los selectores se verifican en un proyecto fuera del repositorio

Cucumber.js no es dependencia de SpecAgile, y sumarlo para dos comandos de la guía no se justifica. La verificación se hace una vez, en un proyecto temporal, y queda registrada con las versiones usadas. Si la guía cambia esos comandos, hay que repetirla.

Al hacerla apareció que Cucumber.js suma los `paths` de su configuración a la ruta del comando. La guía ahora pide no definirlos y pone el patrón de la suite completa en su propio script, `test:e2e`, que llama a `test:e2e:single`. Así el filtro de etiquetas está escrito una sola vez.

*Alternativa descartada*: dos perfiles de Cucumber.js, uno con `paths` y otro sin ellos. Funciona, pero cada proyecto tendría que elegir el perfil correcto en cada comando.

### D9. Un cambio sin deltas se archiva sin el script

El script falla si no hay deltas, y la guía ya lo advierte, pero no dice cómo seguir. Un cambio con `skip_specs: true` no tiene escenarios que comparar. La guía pasa a indicar `node tools/check-living-spec.mjs` y después `specagile archive <change>`.

El preset sigue pidiendo al agente que se detenga cuando el script falla, así que esa decisión la toma una persona.

*Alternativa*: que el script archive esos cambios tras la comprobación estática. Es más cómodo, pero agrega comportamiento nuevo a un cambio que documenta el existente. Puede proponerse aparte.

### Plataformas

- **Windows**: npm instala `specagile` como `.cmd`, y Node.js solo puede ejecutarlo a través de una shell. El nombre del cambio se valida como `kebab-case` antes de llegar a ella y los demás argumentos son fijos. En Node.js 24 o posterior aparece el aviso `DEP0190`, que no afecta al resultado.
- **Rutas**: los mensajes usan `/` en todas las plataformas. Las pruebas arman las rutas con `path.join`.
- **Node.js**: `check-living-spec.mjs` depende de `import.meta.main`. En una versión que no lo tenga, el comando terminaría con código 0 sin comprobar nada. La guía pide 22.20 o posterior. En la 22.20.0 funciona, y la CI la ejecuta.

## Verificación

Hecha el 2026-12-31, en Windows 11 con Node.js 26.13.0. Es posterior a la implementación.

### Antes de las correcciones

Sobre `9074f2e1`, con el `specagile` 9.0.0 instalado en la máquina.

| Comprobación | Cómo | Resultado |
|---|---|---|
| Comprobación estática | `pnpm exec vitest run test/fork/bdd-cucumber.test.ts` | 17 de 17 |
| Archivo protegido, con ADDED | `node --test scripts/bdd-cucumber/archive-bdd.test.mjs` | 1 de 1 |
| MODIFIED, REMOVED y RENAMED | A mano, hasta archivar en un proyecto temporal | Se archivan |
| `@manual` pendiente | A mano | Se archiva |
| Escenario de más, `spec.md` heredado, cambio sin deltas y segundo `--prepare` | A mano | Fallan y el cambio sigue activo |
| Enlace por ruta absoluta y por `..\specagile`, acciones y cambio nuevo | A mano | Correcto |
| Cambio anterior al enlace | A mano, con `specagile instructions proposal --json` | Sin reglas del preset; tres al indicar `preset:` |
| Comandos de instalación y archivo mixto de la guía | A mano, en PowerShell | Los tres archivos en su lugar; el E2E está en la línea 8 y la comprobación aprueba |

### Con las correcciones

**Pruebas del preset**: 38 de 38 en `test/fork/bdd-cucumber*.test.ts`, con la CLI de la rama, en Node.js 26.13.0 y 22.20.0. Las del archivo también pasan sin `specagile` en el PATH. Fallan, como deben, al quitar la comparación de huellas y al agregar un campo desconocido al preset.

**Selectores de la guía** (tarea 5.2): Cucumber.js 13.3.0, en un proyecto temporal con el archivo mixto, la prueba de API y la configuración copiados de la guía. Los pasos y la API de prueba se escribieron para la ocasión. Como control, el proyecto tiene otro `.feature` con un E2E y otra prueba en `pagos.test.ts`.

| Comando | Casos ejecutados |
|---|---|
| `npm run test:e2e:single -- specs/features/ventas/pagos/confirmar-pago.feature` | «El cliente vuelve a confirmar un pago aprobado» |
| `npm run test:e2e:single -- specs/features/ventas/pagos/confirmar-pago.feature:8` | «El cliente vuelve a confirmar un pago aprobado» |
| `node --test --test-name-pattern="^Consultar un pago inexistente$" tests/api/pagos.test.ts` | «Consultar un pago inexistente» |
| `npm run test:e2e` | Los dos E2E, sin el `@api` |
| Los dos primeros, con `paths` en `cucumber.json` | También el otro `.feature`: la discrepancia que corrige la guía |

**Cambio sin deltas** (tarea 3.2): archivado con los dos comandos de la guía, después de que `archive-bdd.mjs` lo rechazara con `no BDD deltas found`.

**Flujo completo** (tarea 5.3): Claude Code, en una tienda de prueba nueva con los skills instalados por la CLI de la rama, Cucumber.js 13.3.0 y Edge con `playwright-core`. Lo recorrió el mismo agente que escribió este cambio, leyendo los skills y las instrucciones que devuelve la CLI. No equivale a la prueba de un agente que no conoce el preset.

| Paso | Resultado |
|---|---|
| Proponer | Un requisito con un E2E y un `@api`; `validate --strict` aprueba |
| Preparar | Un E2E descubierto, sin pasos indefinidos. RED: el botón no existe y la API responde 501 en lugar de 404 |
| Implementar y verificar | GREEN en las dos suites; `--prepare` crea el informe con los dos escenarios pendientes |
| Archivar sin el escenario `@api` en el `.feature` | Se detiene, nombra el escenario y el cambio sigue activo |
| Archivar tras sincronizar el delta, como ofrece `sa-archive` | El script se niega. Moviendo la carpeta como dice el skill quedaban dos especificaciones: la discrepancia que corrige la acción |
| Archivar con la acción corregida | El cambio pasa a `changes/archive/` con su informe, y solo queda el `.feature` |
| Migrar un `spec.md` que dice 409 cuando el `.feature` dice 400 | El preset pide detenerse y consultar. El script no archiva y el original sigue en su lugar |

### Contraste de cada escenario

`check`, `archive` y `preset` son `test/fork/bdd-cucumber.test.ts`, `bdd-cucumber-archive.test.ts` y `bdd-cucumber-preset.test.ts`. Los escenarios de Windows los cubren esas pruebas al ejecutarse en Windows.

| Requisito | Escenario | Evidencia |
|---|---|---|
| Se aplica solo a los cambios que lo usan | Enlazar desde una copia local | `preset`: links from a relative path |
| | Cambio que ya estaba en curso | `preset`: leaves a change in progress as it was |
| | Enlazar en Windows | `preset`: links from a relative path |
| Prepara, verifica y revisa | Consultar las acciones | `preset`: runs one automatic action |
| | Implementar un cambio | Flujo completo |
| | Falta un escenario al archivar | Flujo completo; `archive`: lacks a scenario of the delta |
| | Archivar un cambio completo | Flujo completo |
| Única especificación permanente | Archivar una capacidad nueva | `archive`: archives a reviewed change |
| | Capacidad que solo expone una API | `check`: accepts an API-only feature |
| Un único nivel | Escenario con dos niveles | `check`: rejects invalid scenario tags |
| | Título repetido entre niveles | `check`: reports both locations |
| | Etiqueta de ejecución que no corresponde | `check`: rejects invalid scenario tags |
| | Archivo que mezcla navegador y API | `check`: requires a browser smoke scenario |
| Comprobación estática | Especificación válida | `check`: accepts an API-only feature |
| | Ruta fuera de la jerarquía | `check`: requires a kebab-case domain; requires moving a flat legacy feature |
| | Escenario vacío | `check`: rejects an API scenario without steps; requires a data row |
| | Regla incompleta | `check`: checks the rule name |
| | Archivos fuera de la especificación viva | `check`: reads only the living feature tree |
| | Rutas en Windows | `check`: requires a kebab-case domain |
| Por ruta o por ruta y línea | Ejecutar un archivo mixto por ruta | Selectores de la guía |
| | Ejecutar un escenario por línea | Selectores de la guía |
| | Proyecto con otros .feature | Selectores de la guía |
| Borrador de evidencia | Delta incorporado | `archive`: drafts a pending entry; archives a MODIFIED requirement |
| | Escenario que sobra o falta | `archive`: has a scenario the delta lacks; lacks a scenario |
| | Requisito retirado o renombrado | `archive`: still has a removed rule; still has the former name |
| | Preparar dos veces | `archive`: keeps a report that already exists |
| | Cambio sin deltas | `archive`: says a change that skips specs has no deltas |
| Evidencia revisada y vigente | Evidencia completa | `archive`: archives a reviewed change |
| | Informe ausente o sin revisar | `archive`: requires a complete, reviewed report |
| | Escenario automatizado sin evidencia | `archive`: requires a complete, reviewed report |
| | Escenario manual pendiente | `archive`: archives a pending manual scenario |
| | Contenido modificado después de la revisión | `archive`: rejects the evidence once it changes |
| | Archivar en Windows | `archive`: archives a reviewed change |
| Migrar conserva los requisitos | spec.md heredado sin retirar | `archive`: asks to migrate an inherited spec.md first |
| | .feature en una ruta anterior | `check`: requires moving a flat legacy feature |
| | Discrepancia durante el traslado | Flujo completo, última fila |
| Qué instalar | Instalar siguiendo la guía | `preset`: has a guide that copies files; comandos ejecutados en PowerShell |
| | Actualizar el preset | Leído en `presets/README.md`, "Instalar la comprobación en el proyecto" |
| | Archivar un cambio sin deltas | Cambio sin deltas |

## Risks / Trade-offs

- [El flujo depende de que el agente siga las instrucciones] → Los scripts repiten lo que puede comprobarse sin criterio humano. Si alguien sincroniza igualmente el delta, `archive-bdd.mjs` se niega a archivar.
- [Quien invoca `specagile archive` directamente omite la protección] → La guía y el preset lo advierten. La CLI no puede impedirlo.
- [`-y` archiva aunque queden tareas sin marcar, y la CLI solo avisa] → `sa-archive` revisa las tareas antes de llegar al script. Quien lo ejecuta a mano ve el aviso cuando el cambio ya se archivó.
- [Las copias del guardrail y de los scripts quedan atrás al actualizar el preset] → La guía pide revisarlas por separado.
- [Retirar la única capacidad de un proyecto falla con `LSPEC-01`, porque no quedan `.feature`] → Es consecuencia de la regla. Quien retira todo archiva sin el script.
- [El lector propio de Gherkin puede diferir de Cucumber] → Cucumber descubre los E2E con `--dry-run` antes de implementar.
- [Al escribir la spec después, puede describir lo que hay en lugar de lo que hace falta] → Cada escenario se contrasta con una prueba o con un registro en la tarea 5.1.

## Migration Plan

Nada que migrar en SpecAgile: quien no enlaza el preset no nota el cambio. Un proyecto que lo adopta con especificaciones previas sigue la sección "Verificar y archivar un cambio" de la guía.

Volver atrás: en un proyecto, quitar el preset de `presets:` y cambiar `preset:` por `schema: spec-driven` en los cambios activos. En el repositorio, revertir los commits de la rama.
