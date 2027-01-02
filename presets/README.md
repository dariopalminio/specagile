# Especificación viva con BDD y Cucumber

El preset [`bdd-cucumber`](bdd-cucumber.yaml) usa los archivos `.feature` de
`specs/features/` como especificación permanente de todas las capacidades, incluidas
las API sin interfaz gráfica. El `spec.md` de cada cambio contiene el delta temporal.
Un mismo archivo puede reunir escenarios de navegador y de API.

## Instalar el preset

Desde la raíz de un proyecto inicializado con SpecAgile, enlaza la colección.
Si tienes una copia de este repositorio en `../specagile`, ejecuta lo siguiente.

```sh
specagile preset add bdd-cucumber ../specagile
specagile lifecycle actions
```

Para compartir el enlace con el equipo, una vez publicado el preset puedes
usar la URL del repositorio en lugar de la ruta local.

```sh
specagile preset add bdd-cucumber https://github.com/dariopalminio/specagile
```

El enlace se guarda en `specagile/config.yaml`. El primer preset de la lista
es el predeterminado para los cambios nuevos. Para aplicar este preset a un
cambio existente que usa `spec-driven`, sustituye `schema: spec-driven` por
`preset: bdd-cucumber` en `changes/<cambio>/.specagile.yaml`.

## Instalar el guardrail

El [guardrail de BDD y Cucumber](../docs/guardrails/bdd-cucumber-checklist.md)
define las reglas `LSPEC-xx` para organizar los `.feature`, etiquetar escenarios
y verificar su cobertura. El agente lo consulta antes de implementar. Cuando
falle una comprobación, busca el código en la guía para identificar la regla.

`specagile preset add` enlaza el preset. Para que el agente y el equipo puedan
consultar la guía en el proyecto, cópiala desde la raíz del proyecto con
PowerShell. Si enlazaste el preset por URL, usa como origen una copia del
repositorio de SpecAgile en la misma revisión que el preset.

```powershell
New-Item -ItemType Directory -Force docs/guardrails
Copy-Item ../specagile/docs/guardrails/bdd-cucumber-checklist.md docs/guardrails/bdd-cucumber-checklist.md
```

Añade a las instrucciones del proyecto, por ejemplo en `AGENTS.md`, una
referencia como esta.

> Antes de modificar `specs/features/`, consulta `docs/guardrails/bdd-cucumber-checklist.md`.

Las reglas de navegador se aplican solo a las suites E2E. Adapta las
rutas y los comandos a tu proyecto conservando los identificadores `LSPEC-xx`.

## Instalar la comprobación en el proyecto

El preset exige ejecutar la comprobación de la especificación viva antes de archivar.
Para habilitarla, copia [check-living-spec.mjs](../scripts/bdd-cucumber/check-living-spec.mjs)
y [archive-bdd.mjs](../scripts/bdd-cucumber/archive-bdd.mjs) juntos a `tools/` en tu proyecto.
Con la copia local del ejemplo,
en PowerShell puedes hacerlo así.

```powershell
New-Item -ItemType Directory -Force tools
Copy-Item ../specagile/scripts/bdd-cucumber/check-living-spec.mjs tools/check-living-spec.mjs
Copy-Item ../specagile/scripts/bdd-cucumber/archive-bdd.mjs tools/archive-bdd.mjs
```

Usa Node.js 22.20 o posterior y la CLI `specagile` disponible en el PATH para archivar.
Para ejecutar solo la comprobación estática, usa
`node tools/check-living-spec.mjs` desde la raíz del proyecto. Si tu proyecto usa
`package.json`, puedes añadir el siguiente comando a `scripts` y mencionarlo
en las instrucciones del proyecto.

```json
{
  "scripts": {
    "check:living-spec": "node tools/check-living-spec.mjs"
  }
}
```

Ejecuta `npm run check:living-spec` desde la raíz. También puedes pasar la
raíz como argumento, por ejemplo `node tools/check-living-spec.mjs ../mi-app`.
El script lee únicamente los `.feature` de `specs/features/` con palabras clave de
Gherkin en inglés. Comprueba las rutas y etiquetas (`LSPEC-01`, `LSPEC-03` a
`LSPEC-07`), las reglas y los niveles (`LSPEC-38` y `LSPEC-39`) y la unicidad de
los títulos de `@api`, `@unit` y `@build` (`LSPEC-40`). La selección de `@smoke`
es estática. Confirma el descubrimiento y la ejecución en cada suite.
Para las demás reglas, consulta las secciones **How to run the validation**
y **Semantic rules** del guardrail.

Al ejecutar `specagile preset update`, revisa por separado los cambios del
guardrail y de ambos scripts e incorpóralos a las copias locales de tu proyecto.

## Escribir un escenario

Usa la ruta `specs/features/<dominio>/<capacidad>/<feature>.feature` en
`kebab-case` y palabras clave de Gherkin en inglés. Por ejemplo, en
`specs/features/ventas/pagos/confirmar-pago.feature`, usa `@ventas` para el dominio
y `@pagos` para la capacidad (`LSPEC-03` y `LSPEC-04`). En este ejemplo, evitar
cobros duplicados es parte de la prueba mínima del flujo de pago (`LSPEC-06`).

```gherkin
@ventas @pagos
Feature: Confirmación de pago

  Rule: Evitar cobros duplicados
    El sistema MUST cobrar cada pedido una sola vez.

    @smoke
    Scenario: El cliente vuelve a confirmar un pago aprobado
      Given el cliente ya pagó su pedido
      When vuelve a confirmar el pago
      Then ve el comprobante original
      And el pedido registra un solo cobro
```

Cada requisito corresponde a una `Rule:` con el mismo nombre y una descripción
con `MUST`. Cada escenario de `ADDED` o `MODIFIED` conserva su nombre y
comportamiento en un escenario propio. Elige un único nivel por escenario.

| Etiqueta de nivel | Cómo se verifica |
| --- | --- |
| Sin etiqueta de nivel | Cucumber ejecuta el flujo E2E visible para el usuario. |
| `@api` | Una prueba de integración llama directamente a la API y comprueba su respuesta y efectos. |
| `@unit` | Una prueba unitaria o de componente lleva el título exacto del escenario. |
| `@build` | Una prueba del paquete compilado lleva el título exacto del escenario. |
| `@manual` | Una persona registra el resultado. Sin evidencia queda pendiente. |

Incluye el filtro `not @wip and not @manual and not @unit and not @build and not @api`
en los perfiles y comandos de Cucumber (`LSPEC-12`). Según `LSPEC-05`, cada escenario
E2E o manual debe llevar su propia etiqueta de ejecución (`@smoke`, `@sanity`
o `@regression`). Omítela en los escenarios `@api`, `@unit` y `@build`.

## Verificar una API sin navegador

En `specs/features/ventas/pagos/consultar-pago.feature` puedes definir un contrato
de API. Usa `@api` sobre el escenario. Cada archivo con flujos de navegador conserva
al menos un E2E `@smoke`. Un archivo exclusivo de API necesita al menos una prueba
de integración activa y puede ejecutarse sin instalar Cucumber.

```gherkin
@ventas @pagos
Feature: Consulta de pagos

  Rule: Informar de pagos inexistentes
    La API MUST devolver 404 cuando el pago solicitado no existe.

    @api
    Scenario: Consultar un pago inexistente
      Given el pago solicitado no existe
      When se consulta el pago por su identificador
      Then la respuesta tiene estado 404
```

Crea una prueba con el título exacto en la suite de integración del proyecto.
El siguiente ejemplo usa Node.js y una API de prueba que reserva el identificador
`inexistente` para pagos ausentes. Para reproducirlo, guarda este código en `tests/api/pagos.test.ts`.

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('Consultar un pago inexistente', async () => {
  const url = new URL('/pagos/inexistente', process.env.API_BASE_URL);
  const response = await fetch(url);
  assert.equal(response.status, 404);
});
```

Con Node.js 22.20 o posterior, define `API_BASE_URL` con la URL de tu entorno
de pruebas y ejecuta `node --test tests/api/pagos.test.ts`. Comprueba en el
informe que el escenario se ejecutó y pasó. El título debe ser único entre
los escenarios `@api`, `@unit` y `@build`.

## Ejecutar por ruta o por ruta:línea

Para probar ambos selectores, mueve la `Rule:` completa de `consultar-pago.feature`
al final de `confirmar-pago.feature` y elimina el archivo que quedó sin escenarios.
Conserva las líneas en blanco del ejemplo de confirmación. La primera línea es
`@ventas @pagos` y la línea 8 contiene `Scenario: El cliente vuelve a confirmar un pago aprobado`.

Con Cucumber.js y los pasos del proyecto configurados, añade estos scripts a
`scripts` en `package.json`. Ejecuta los comandos desde la raíz del proyecto.

```json
{
  "test:e2e": "npm run test:e2e:single -- \"specs/features/**/*.feature\"",
  "test:e2e:sanity": "npm run test:e2e -- --tags \"@smoke or @sanity\"",
  "test:e2e:single": "cucumber-js --tags \"not @wip and not @manual and not @unit and not @build and not @api\""
}
```

Usa `test:e2e` para la suite completa y deja `paths` fuera de la configuración de
Cucumber.js. Si la defines, Cucumber.js suma esas rutas a la del comando y ejecuta
también los demás `.feature`. Indica en `import` dónde están los pasos si los
guardas fuera de `specs/features/`, por ejemplo en este `cucumber.json`.

```json
{
  "default": {
    "import": ["features/step_definitions/**/*.js"]
  }
}
```

**Por ruta**, ejecuta las dos suites del archivo mixto. Para seleccionar el
`@api` en Node.js, pasa su título exacto a `--test-name-pattern`.

```sh
npm run test:e2e:single -- specs/features/ventas/pagos/confirmar-pago.feature
node --test --test-name-pattern="^Consultar un pago inexistente$" tests/api/pagos.test.ts
```

**Por ruta:línea**, ejecuta solo el escenario E2E.

```sh
npm run test:e2e:single -- specs/features/ventas/pagos/confirmar-pago.feature:8
```

Compara los títulos de los informes con la selección esperada (`LSPEC-15` y
`LSPEC-20`). Por ruta, Cucumber debe ejecutar solo «El cliente vuelve a confirmar
un pago aprobado» y Node.js solo «Consultar un pago inexistente». Por línea,
debe aparecer únicamente el primero. Si falta un caso o aparece uno extra,
la selección falla. Comprueba también el resultado de cada caso en su informe.

## Qué ejecutar en local y qué en el CI

El preset pide en `tasks.md` las dos ejecuciones del final del cambio y deja la
regresión completa para el CI.

| Momento | Selección E2E | Comando de ejemplo |
| --- | --- | --- |
| Durante la implementación | El `.feature` o el escenario en curso | `npm run test:e2e:single -- <ruta>` |
| Al terminar el cambio, en local | Todos los E2E de los `.feature` añadidos o modificados, incluidos los `@regression` | `npm run test:e2e:single -- <ruta> <ruta>` |
| Al terminar el cambio, en local | `@smoke` y `@sanity` de toda la suite | `npm run test:e2e:sanity` |
| En el CI, antes de fusionar | Todos los E2E | `npm run test:e2e` |

Si el cambio no toca ningún `.feature` con E2E, ejecuta en local solo la selección sanity.
Las pruebas `@api`, `@unit` y `@build` se ejecutan siempre, sin depender de esta tabla.

Documenta estos comandos en las instrucciones del proyecto, por ejemplo en `AGENTS.md`,
con los nombres que uses, para que el agente los escriba en las tareas. Indica también
si el CI ejecuta la regresión completa. Si no lo hace, el preset la exige en local.

En un cambio que afecta a varios componentes, el agente puede proponer además la
regresión local como opcional. Aparece sin casilla en `tasks.md` para que el cambio
pueda completarse sin ella.

## Verificar y archivar un cambio

1. **Antes de implementar**, prepara cada archivo y demuestra el fallo esperado
   en la suite de su nivel. Ejecuta `--dry-run` de Cucumber solo donde haya E2E.
2. **Al terminar**, ejecuta las pruebas de cada nivel y registra los resultados.
   Si el cambio incluye E2E y `@api`, registra la evidencia de ambas suites.
3. **Antes de archivar**, compara cada delta con su archivo vigente. Si existe
   `specs/<ruta>/spec.md` heredado, migra primero **todos** sus requisitos al
   destino canónico de `design.md`, incluidos los que el cambio deja intactos.
   Verifica la equivalencia antes de retirar el original. Si hay discrepancias,
   detente y resuélvelas antes de continuar.
4. **Genera el borrador** desde la raíz con `node tools/archive-bdd.mjs <change> --prepare`.
   El script valida todo el árbol, lee los deltas con `specagile show --json`
   y crea `changes/<change>/bdd-evidence.json` sin sobrescribir un informe existente.
   Requiere al menos un delta. Para ADDED y MODIFIED compara la regla y los
   títulos de los escenarios en ambos sentidos. Para REMOVED comprueba que la
   regla desapareció y para RENAMED que solo queda el nombre nuevo.
5. **Completa el informe.** En cada escenario de `mappings`, registra el resultado
   de su nivel y una referencia al informe de la suite que permita localizarlo.
   Por ejemplo, una entrada aprobada podría quedar así.

   ```json
   {
     "name": "El cliente vuelve a confirmar un pago aprobado",
     "level": "E2E",
     "result": "passed",
     "evidence": "CI 418 / Cucumber / confirmar-pago.feature:8"
   }
   ```

   Solo los `@manual` sin verificar pueden conservar `pending` y la referencia
   vacía. Contrasta el texto normativo, las condiciones, los resultados esperados
   y el nivel con el delta y el diseño. Verifica las referencias y todos los
   ejemplos de cada escenario. Marca `reviewed` como `true` solo tras esa revisión.
   El script comprueba la estructura y la presencia de referencias. La persona
   o agente que revisa determina la equivalencia semántica y consulta las suites.
6. **Archiva** con `node tools/archive-bdd.mjs <change>`. El script repite las
   comprobaciones y compara las huellas SHA-256 de los deltas y archivos afectados.
   Si cambió alguno, guarda el informe anterior fuera del cambio, genera otro
   borrador y repite la revisión y las pruebas afectadas. Si cambió el código o
   el entorno, actualiza los resultados aunque las huellas sigan vigentes.
   Solo tras superar las comprobaciones ejecuta `specagile archive <change> --skip-specs -y`.
   El informe se archiva junto con el cambio. Invocar la CLI directamente omite
   la protección del script.

Ante cualquier error, los dos scripts devuelven código 1 y el cambio sigue activo.
La comprobación estática identifica cada incumplimiento con `LSPEC-xx`. Los demás
errores de `archive-bdd.mjs` nombran el archivo, la regla o el escenario que revisar.
Si aparece `LSPEC-01`, comprueba la raíz indicada y que exista al menos un
`.feature` en `specs/features/`. Antes de archivar, comprueba por separado que cada
capacidad afectada tenga una sola especificación vigente (`LSPEC-37`).

### Archivar un cambio sin deltas

Un cambio con `skip_specs: true` en su `.specagile.yaml`, por ejemplo una
refactorización, no tiene escenarios que comparar. `archive-bdd.mjs` lo rechaza con
`no BDD deltas found` y el agente se detiene. Confirma que el cambio no altera el
comportamiento especificado y archívalo tú desde la raíz.

```sh
node tools/check-living-spec.mjs
specagile archive <change>
```

Si la comprobación falla, corrige los `.feature` antes de archivar.

`Living spec OK` confirma las comprobaciones estáticas. Para demostrar que
el comportamiento funciona, ejecuta las suites correspondientes a los niveles presentes.
