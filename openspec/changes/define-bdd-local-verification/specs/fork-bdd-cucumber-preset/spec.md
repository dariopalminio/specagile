# Spec Delta

## ADDED Requirements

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
