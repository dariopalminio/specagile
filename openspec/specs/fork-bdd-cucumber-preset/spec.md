# fork-bdd-cucumber-preset Specification

## Purpose

Define qué ofrece el preset `bdd-cucumber` a un proyecto que quiere sus archivos `.feature` como única especificación permanente: cómo se enlaza, cómo se escriben y comprueban los `.feature`, en qué nivel se verifica cada escenario y qué evidencia hace falta para archivar un cambio.

## Requirements

### Requirement: El preset se aplica solo a los cambios que lo usan
SpecAgile SHALL ofrecer el preset `bdd-cucumber` en la colección de su repositorio. Al enlazarlo, los cambios nuevos SHALL usarlo por defecto si es el primero de la lista. Un cambio que ya existía SHALL conservar su configuración hasta que su `.specagile.yaml` indique `preset: bdd-cucumber`.

#### Scenario: Enlazar desde una copia local
- **GIVEN** un proyecto con SpecAgile y una copia del repositorio en `../specagile`
- **WHEN** el usuario ejecuta `specagile preset add bdd-cucumber ../specagile` y después `specagile new change place-order`
- **THEN** `specagile/config.yaml` enlaza el preset y `changes/place-order/.specagile.yaml` contiene `preset: bdd-cucumber`

#### Scenario: Cambio que ya estaba en curso
- **GIVEN** un cambio creado con `schema: spec-driven` antes de enlazar el preset
- **WHEN** el usuario enlaza el preset
- **THEN** las instrucciones de ese cambio no incluyen el contexto ni las reglas del preset
- **AND** las incluyen cuando el usuario sustituye esa línea por `preset: bdd-cucumber`

#### Scenario: Enlazar en Windows
- **GIVEN** en Windows, un proyecto en `D:\repos\shop` y una copia del repositorio en `D:\repos\specagile`
- **WHEN** el usuario ejecuta `specagile preset add bdd-cucumber ..\specagile`
- **THEN** el preset queda enlazado y `specagile lifecycle actions` muestra sus acciones

### Requirement: El flujo prepara, verifica y revisa los .feature
Un cambio que usa el preset SHALL ejecutar una acción automática en tres momentos: antes de implementar, para pasar el delta a los `.feature` y demostrar que las pruebas nuevas fallan; al completar la implementación, para verificar cada escenario en su nivel; y antes de archivar, para comprobar que los `.feature` contienen todo el delta. Una acción que encuentra un bloqueo SHALL detener el flujo e informar de él.

#### Scenario: Consultar las acciones
- **GIVEN** un proyecto cuyo preset predeterminado es `bdd-cucumber`
- **WHEN** el usuario ejecuta `specagile lifecycle actions`
- **THEN** la salida muestra una acción automática del preset en `change.apply.before`, otra en `change.apply.completed` y otra en `change.archive.before`

#### Scenario: Implementar un cambio
- **GIVEN** un cambio con un requisito nuevo y dos escenarios
- **WHEN** el usuario pide implementarlo con `sa-implement`
- **THEN** el agente escribe la `Rule:` con sus dos escenarios y muestra que sus pruebas fallan antes de implementar el comportamiento
- **AND** al terminar presenta los escenarios descubiertos, ejecutados, aprobados, fallidos y pendientes de cada nivel

#### Scenario: Falta un escenario al archivar
- **GIVEN** un delta con dos escenarios y un `.feature` que solo contiene uno
- **WHEN** el usuario pide archivar el cambio con `sa-archive`
- **THEN** el agente se detiene, nombra el escenario que falta y deja el cambio activo

#### Scenario: Archivar un cambio completo
- **GIVEN** un cambio verificado, con su informe revisado
- **WHEN** el usuario pide archivarlo con `sa-archive`
- **THEN** el agente no ofrece sincronizar el delta y archiva con `node tools/archive-bdd.mjs <change>`

### Requirement: Los .feature son la única especificación permanente
Cada capacidad, incluida una API sin interfaz gráfica, SHALL tener su especificación en `specs/features/<dominio>/<capacidad>/<feature>.feature`. Cada requisito nuevo o modificado SHALL corresponder a una `Rule:` con el mismo nombre y su texto normativo con `MUST`, y cada escenario del delta SHALL corresponder a un escenario propio con el mismo nombre. Archivar un cambio SHALL dejar el proyecto sin un `spec.md` permanente de esas capacidades.

#### Scenario: Archivar una capacidad nueva
- **GIVEN** un delta en `changes/place-order/specs/shop/orders/checkout/spec.md` incorporado a `specs/features/shop/orders/checkout.feature`
- **WHEN** el cambio se archiva
- **THEN** el `.feature` conserva la especificación y no existe `specs/shop/orders/checkout/spec.md`

#### Scenario: Capacidad que solo expone una API
- **GIVEN** un `.feature` cuyos escenarios son todos `@api`
- **WHEN** el usuario ejecuta la comprobación estática en un proyecto sin Cucumber
- **THEN** la comprobación aprueba el archivo

### Requirement: Cada escenario se verifica en un único nivel
Un escenario SHALL tener un solo nivel. Sin etiqueta de nivel, lo verifica Cucumber como flujo E2E. Con `@api`, `@unit` o `@build`, lo verifica una prueba activa que lleva su título exacto, único entre esos tres niveles. Con `@manual`, lo verifica una persona. Los E2E y los manuales SHALL llevar `@smoke`, `@sanity` o `@regression`; los demás SHALL omitirlas.

#### Scenario: Escenario con dos niveles
- **WHEN** un escenario lleva `@api` y `@unit`
- **THEN** la comprobación estática falla con `LSPEC-39` y nombra el escenario

#### Scenario: Título repetido entre niveles
- **GIVEN** un escenario `@api` y otro `@unit` con el mismo título en dos archivos
- **WHEN** el usuario ejecuta la comprobación estática
- **THEN** falla con `LSPEC-40` e indica el archivo y la línea de los dos

#### Scenario: Etiqueta de ejecución que no corresponde
- **WHEN** un escenario `@api` lleva `@smoke`, o un escenario `@manual` no lleva ninguna etiqueta de ejecución
- **THEN** la comprobación estática falla con `LSPEC-05`

#### Scenario: Archivo que mezcla navegador y API
- **GIVEN** un `.feature` con un escenario `@api` y un E2E etiquetado `@regression`
- **WHEN** el usuario ejecuta la comprobación estática
- **THEN** falla con `LSPEC-06` porque el archivo no tiene un E2E `@smoke` ejecutable

### Requirement: La comprobación estática identifica cada incumplimiento
`node tools/check-living-spec.mjs` SHALL revisar todos los `.feature` de `specs/features/`, terminar con código 1 si alguno incumple una regla y mostrar, por cada incumplimiento, su código `LSPEC-xx` y el archivo, con `/` como separador en todas las plataformas. Si todo es correcto, SHALL terminar con código 0, con la cantidad de escenarios de cada nivel y la aclaración de que la comprobación es estática.

#### Scenario: Especificación válida
- **GIVEN** un proyecto con un `.feature` válido y un único escenario `@api`
- **WHEN** el usuario ejecuta la comprobación
- **THEN** termina con código 0 y muestra `Living spec OK (static checks)`, `1 features`, `0 E2E scenarios` y `1 @api`

#### Scenario: Ruta fuera de la jerarquía
- **WHEN** existe `specs/features/checkout.feature` o `specs/features/shop/orders/Bad_name.feature`
- **THEN** la comprobación falla con `LSPEC-01`, nombra el archivo e indica la ruta que debe tener

#### Scenario: Escenario vacío
- **WHEN** un escenario no tiene pasos, o un `Scenario Outline` no tiene filas de datos en sus ejemplos
- **THEN** la comprobación falla con `LSPEC-06`, nombra el escenario y no declara válida la especificación

#### Scenario: Regla incompleta
- **WHEN** una `Rule:` no tiene nombre, texto normativo con `MUST` o ningún escenario
- **THEN** la comprobación falla con `LSPEC-38` por cada parte que falta

#### Scenario: Archivos fuera de la especificación viva
- **GIVEN** un proyecto con `.feature` válidos y un `other/draft.feature` inválido
- **WHEN** el usuario ejecuta la comprobación
- **THEN** la comprobación termina con código 0, porque solo lee `specs/features/`

#### Scenario: Rutas en Windows
- **GIVEN** en Windows, un proyecto en `D:\repos\shop` con `specs\features\shop\find.feature`
- **WHEN** el usuario ejecuta `node tools\check-living-spec.mjs`
- **THEN** el error nombra `specs/features/shop/find.feature`

### Requirement: Los escenarios se ejecutan por ruta o por ruta y línea
La guía del preset SHALL incluir comandos que el usuario pueda copiar para ejecutar los escenarios de un `.feature` por su ruta, y un único escenario E2E por `ruta:línea`, desde la raíz del proyecto. Cucumber SHALL ejecutar solo los escenarios E2E, aunque el archivo contenga otros niveles.

#### Scenario: Ejecutar un archivo mixto por ruta
- **GIVEN** el archivo `confirmar-pago.feature` de la guía, con un E2E y un `@api`
- **WHEN** el usuario ejecuta los dos comandos por ruta de la guía
- **THEN** el informe de Cucumber contiene solo «El cliente vuelve a confirmar un pago aprobado»
- **AND** el informe de Node.js contiene como ejecutado solo «Consultar un pago inexistente»

#### Scenario: Ejecutar un escenario por línea
- **GIVEN** el mismo archivo, con el escenario E2E en la línea 8
- **WHEN** el usuario ejecuta el comando de la guía con `confirmar-pago.feature:8`
- **THEN** el informe de Cucumber contiene únicamente «El cliente vuelve a confirmar un pago aprobado»

#### Scenario: Proyecto con otros .feature
- **GIVEN** un proyecto con más archivos `.feature` y Cucumber.js configurado como indica la guía
- **WHEN** el usuario ejecuta un archivo por su ruta
- **THEN** el informe no contiene escenarios de los demás archivos
- **AND** el comando de la guía para la suite completa ejecuta los E2E de todos

### Requirement: El borrador de evidencia compara el delta con los .feature
`node tools/archive-bdd.mjs <change> --prepare` SHALL comprobar que los `.feature` reflejan cada operación del delta y crear `changes/<change>/bdd-evidence.json` con un resultado pendiente por escenario. Si hay una diferencia, SHALL terminar con código 1, nombrarla y no crear el informe. Un informe existente SHALL quedar intacto.

#### Scenario: Delta incorporado
- **GIVEN** un delta ADDED o MODIFIED cuya `Rule:` tiene los mismos escenarios
- **WHEN** el usuario prepara el borrador
- **THEN** el informe contiene cada escenario con su nivel, `pending` y la evidencia vacía, y `reviewed` es `false`

#### Scenario: Escenario que sobra o falta
- **WHEN** la `Rule:` tiene un escenario que no está en el delta, o al revés
- **THEN** el comando falla y muestra los escenarios esperados y los encontrados

#### Scenario: Requisito retirado o renombrado
- **WHEN** el delta retira o renombra un requisito y el `.feature` todavía contiene la regla con el nombre anterior
- **THEN** el comando falla y nombra esa regla

#### Scenario: Preparar dos veces
- **GIVEN** un cambio con un informe ya completado
- **WHEN** el usuario vuelve a preparar el borrador
- **THEN** el comando falla y el informe conserva su contenido

#### Scenario: Cambio sin deltas
- **GIVEN** un cambio con `skip_specs: true`
- **WHEN** el usuario prepara el borrador o intenta archivar con el script
- **THEN** el comando falla con un mensaje que dice que no hay deltas, y el cambio sigue activo

### Requirement: Archivar exige evidencia revisada y vigente
`node tools/archive-bdd.mjs <change>` SHALL archivar el cambio solo si la especificación viva es válida, el informe está marcado como revisado, corresponde al contenido actual de los deltas y los `.feature`, y cada escenario automatizado tiene un resultado aprobado con una referencia. En cualquier otro caso SHALL terminar con código 1, decir qué falta y dejar el cambio activo.

#### Scenario: Evidencia completa
- **GIVEN** un informe revisado, con todos los escenarios aprobados y su referencia
- **WHEN** el usuario ejecuta el script
- **THEN** el cambio pasa a `changes/archive/` junto con su informe

#### Scenario: Informe ausente o sin revisar
- **WHEN** falta el informe, o `reviewed` no es `true`
- **THEN** el script falla, indica cómo generarlo o que falta la revisión, y el cambio sigue activo

#### Scenario: Escenario automatizado sin evidencia
- **WHEN** un escenario `@api` sigue pendiente, o está aprobado sin referencia
- **THEN** el script falla y nombra el escenario y su nivel

#### Scenario: Escenario manual pendiente
- **GIVEN** un informe revisado cuyo único escenario pendiente es `@manual`
- **WHEN** el usuario ejecuta el script
- **THEN** el cambio se archiva y el informe conserva ese escenario como pendiente

#### Scenario: Contenido modificado después de la revisión
- **WHEN** un delta o un `.feature` afectado cambia después de preparar el informe
- **THEN** el script falla porque la evidencia ya no está vigente

#### Scenario: Archivar en Windows
- **GIVEN** en Windows, `specagile` instalado con npm y un delta en `changes\place-order\specs\shop\orders\checkout\spec.md`
- **WHEN** el usuario ejecuta `node tools\archive-bdd.mjs place-order` con la evidencia completa
- **THEN** el cambio se archiva igual que en macOS y Linux

### Requirement: Migrar una especificación heredada conserva sus requisitos
Un cambio que toca una capacidad con un `spec.md` permanente o con un `.feature` fuera de la jerarquía SHALL registrar en `design.md` la ruta de origen y la de destino, y trasladar todos sus requisitos y escenarios, incluidos los que el cambio no modifica, antes de retirar el original. Mientras el original siga en su lugar, el cambio SHALL permanecer activo.

#### Scenario: spec.md heredado sin retirar
- **GIVEN** `specs/shop/orders/checkout/spec.md` y su `.feature` en la ruta canónica
- **WHEN** el usuario intenta preparar o archivar un cambio de esa capacidad con el script
- **THEN** el script falla y pide migrar ese `spec.md` primero

#### Scenario: .feature en una ruta anterior
- **GIVEN** `specs/features/checkout.feature` y otro `.feature` en su ruta canónica
- **WHEN** el usuario mueve el primero a `specs/features/sales/orders/checkout.feature`
- **THEN** la comprobación estática, que antes fallaba con `LSPEC-01`, termina con código 0 y cuenta los dos archivos

#### Scenario: Discrepancia durante el traslado
- **WHEN** el origen y el destino difieren en un requisito, una condición o un resultado esperado
- **THEN** el agente conserva el original, muestra la diferencia y consulta antes de continuar

### Requirement: La guía indica qué instalar en el proyecto
La guía SHALL nombrar los tres archivos que el usuario copia a su proyecto, con su origen y su destino: el guardrail `bdd-cucumber-checklist.md` y los scripts `check-living-spec.mjs` y `archive-bdd.mjs`. SHALL decir que actualizar el preset no actualiza esas copias, y qué hacer con un cambio sin deltas, que el script de archivo no admite.

#### Scenario: Instalar siguiendo la guía
- **GIVEN** un proyecto nuevo con SpecAgile
- **WHEN** el usuario ejecuta los comandos de instalación de la guía
- **THEN** el proyecto tiene `docs/guardrails/bdd-cucumber-checklist.md`, `tools/check-living-spec.mjs` y `tools/archive-bdd.mjs`

#### Scenario: Actualizar el preset
- **WHEN** el usuario consulta en la guía cómo actualizar
- **THEN** la guía indica revisar por separado el guardrail y los dos scripts copiados

#### Scenario: Archivar un cambio sin deltas
- **GIVEN** un cambio con `skip_specs: true` que usa el preset
- **WHEN** el usuario consulta en la guía cómo archivarlo
- **THEN** la guía indica ejecutar la comprobación estática y después `specagile archive <change>`

### Requirement: Las tareas separan la verificación local de la regresión del CI
En un proyecto con E2E, la tarea final de comprobación de integración SHALL exigir en local todos los E2E de los `.feature` que el cambio añade o modifica y la selección sanity (`@smoke` y `@sanity`) de toda la suite, con los comandos que documenta el proyecto. La regresión completa SHALL quedar para el CI si el proyecto la ejecuta antes de fusionar. Si no, la tarea SHALL exigirla en local.

#### Scenario: Cambio con E2E
- **GIVEN** un proyecto cuyo CI ejecuta la regresión completa en cada pull request y un cambio que añade un `.feature` con E2E
- **WHEN** el usuario pide las tareas del cambio
- **THEN** la tarea final exige todos los E2E de ese `.feature`, incluidos los `@regression`, y la selección sanity, con los comandos del proyecto
- **AND** pide comprobar que el informe incluye ese `.feature`
- **AND** indica que la regresión completa queda para el CI

#### Scenario: Cambio sin E2E modificados
- **GIVEN** un proyecto con E2E y un cambio que solo añade escenarios `@unit` en un `.feature` sin E2E
- **WHEN** el usuario pide las tareas del cambio
- **THEN** la tarea final exige la selección sanity y no una ejecución que seleccionaría cero escenarios

#### Scenario: CI sin regresión
- **GIVEN** un proyecto con E2E cuyo CI no ejecuta la regresión completa
- **WHEN** el usuario pide las tareas de un cambio
- **THEN** la tarea final exige la regresión completa en local

#### Scenario: Regresión local opcional
- **GIVEN** un cambio que afecta a varios componentes en un proyecto cuyo CI ejecuta la regresión completa
- **WHEN** `tasks.md` propone la regresión local como opcional, con su motivo, y el usuario completa las demás tareas
- **THEN** el cambio consta como completo aunque esa regresión no se haya ejecutado

#### Scenario: Consultar las instrucciones
- **GIVEN** un cambio que usa el preset
- **WHEN** el usuario ejecuta `specagile instructions tasks --change place-order --json`
- **THEN** `rules` contiene la política de verificación local y de CI, sin comandos de un gestor de paquetes concreto

### Requirement: La guía incluye un comando para la selección sanity
La guía del preset SHALL incluir un comando que el usuario pueda copiar para ejecutar la selección sanity de toda la suite desde la raíz del proyecto, con el mismo resultado en Windows, macOS y Linux. SHALL decir qué selección se ejecuta durante la implementación, al terminar y en el CI.

#### Scenario: Ejecutar la selección sanity
- **GIVEN** un proyecto con los scripts de la guía y escenarios `@smoke`, `@sanity`, `@regression` y `@api`
- **WHEN** el usuario ejecuta el comando de la guía para la selección sanity
- **THEN** el informe de Cucumber contiene los E2E `@smoke` y `@sanity` de todos los `.feature`, y ningún `@regression` ni `@api`

#### Scenario: Ejecutar la selección sanity en Windows
- **GIVEN** en Windows, el mismo proyecto en `D:\repos\shop`
- **WHEN** el usuario ejecuta ese comando en PowerShell
- **THEN** el informe contiene los mismos escenarios

#### Scenario: Consultar qué se ejecuta en cada momento
- **WHEN** el usuario consulta la guía
- **THEN** encuentra la selección que corresponde a la implementación, al final del cambio y al CI
