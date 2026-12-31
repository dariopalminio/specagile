# Especificación viva con BDD y Cucumber

El preset [`bdd-cucumber`](bdd-cucumber.yaml) usa los archivos `.feature` de
`specs/features/` como única fuente de verdad para las capacidades con interfaz
de usuario. El `spec.md` de un cambio propone qué modificar. Antes de archivarlo,
el agente comprueba que el `.feature` ya refleja el cambio. Las capacidades sin
interfaz de usuario conservan su `spec.md` y se sincronizan como de costumbre.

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

La guía presupone un monorepo con suites E2E y comandos de pnpm. Adapta las
rutas y los comandos a tu proyecto conservando los identificadores `LSPEC-xx`.

## Instalar la comprobación en el proyecto

El preset pide al agente que ejecute la comprobación del proyecto si existe.
Para habilitarla, copia [check-living-spec.mjs](../scripts/bdd-cucumber/check-living-spec.mjs)
a `tools/check-living-spec.mjs` en tu proyecto. Con la copia local del ejemplo,
en PowerShell puedes hacerlo así.

```powershell
New-Item -ItemType Directory -Force tools
Copy-Item ../specagile/scripts/bdd-cucumber/check-living-spec.mjs tools/check-living-spec.mjs
node tools/check-living-spec.mjs
```

El script solo requiere Node.js. Para que el agente encuentre el comando,
añade esta entrada a `scripts` en el `package.json` del proyecto y menciónala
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
El comando `npm run check:living-spec` equivale al `pnpm lint:spec` de la guía
si ambos ejecutan el mismo script. Este comprueba `LSPEC-07`, `LSPEC-37` a
`LSPEC-40` y la parte de `LSPEC-05` que corresponde a `@unit` y `@build`.
Para las demás reglas, consulta las secciones **How to run the validation**
y **Semantic rules** del guardrail.

Al ejecutar `specagile preset update`, revisa por separado los cambios del
guardrail y del script e incorpóralos a las copias locales de tu proyecto.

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
| `@unit` | Una prueba unitaria o de componente lleva el título exacto del escenario. |
| `@build` | Una prueba del paquete compilado lleva el título exacto del escenario. |
| `@manual` | Una persona registra el resultado. Sin evidencia queda pendiente. |

Incluye el filtro `not @wip and not @manual and not @unit and not @build`
en los perfiles y comandos de Cucumber (`LSPEC-12`). Según `LSPEC-05`, cada escenario
E2E o manual debe llevar su propia etiqueta de ejecución (`@smoke`, `@sanity`
o `@regression`). Omítela en los escenarios `@unit` y `@build`.

## Verificar y archivar un cambio

Las tres acciones automáticas de `specagile lifecycle actions` guían al agente.

1. **Antes de implementar**, actualiza los `.feature`, comprueba los pasos
   con `--dry-run` y verifica que los escenarios E2E nuevos fallen por el
   comportamiento que falta.
2. **Al terminar la implementación**, compara los escenarios con el cambio,
   ejecuta las pruebas de cada nivel y registra los resultados y pendientes.
3. **Antes de archivar**, comprueba que el `.feature` incorpore todos los
   requisitos y escenarios del cambio. Para las capacidades con `.feature`,
   elige **Archive without syncing** para evitar un `spec.md` duplicado.

El script devuelve código 1 e identifica cada incumplimiento con `LSPEC-xx`.
Si aparece `LSPEC-01`, comprueba la raíz indicada y que exista al menos un
`.feature` en `specs/features/`. Para `@unit` y `@build`, busca pruebas bajo
`packages/` en archivos `*.test.ts`, `*.test.tsx`, `*.build.ts` y `*.build.tsx`.
Si tu proyecto usa otra estructura, adapta esas rutas en la copia local.

`Living spec OK` confirma las comprobaciones estáticas. Para demostrar que
el comportamiento funciona, ejecuta también Cucumber y las pruebas del proyecto.
