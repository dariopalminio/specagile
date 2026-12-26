# fork-command-set Specification

## Purpose

Define qué comandos de la CLI de OpenSpec no ofrece SpecAgile, qué responde al ejecutarlos y con qué comando se hace lo mismo. Así un script o una costumbre que viene de OpenSpec o de una versión anterior encuentra el comando vigente.

## Requirements

### Requirement: Un comando retirado dice qué usar en su lugar
`specagile experimental`, `specagile change` y `specagile spec`, con cualquier subcomando, argumento u opción, SHALL responder con un error que dice que el comando ya no está disponible y nombra el vigente. SHALL terminar con un código distinto de cero, sin leer ni escribir en el proyecto. Con `--json`, la salida estándar SHALL ser un solo documento JSON cuyo `status` tiene un diagnóstico con código `command_removed`.

#### Scenario: Subcomandos de change
- **WHEN** el usuario ejecuta `specagile change list`, `specagile change show add-login` o `specagile change validate add-login --strict`
- **THEN** la salida de error nombra, respectivamente, `specagile list`, `specagile show <name> --type change` o `specagile validate <name> --type change`
- **AND** el comando termina con un código distinto de cero y la salida estándar queda vacía

#### Scenario: Subcomandos de spec
- **WHEN** el usuario ejecuta `specagile spec list --long`, `specagile spec show auth -r 1` o `specagile spec validate auth`
- **THEN** la salida de error nombra, respectivamente, `specagile list --specs`, `specagile show <id> --type spec` o `specagile validate <id> --type spec`
- **AND** el comando termina con un código distinto de cero

#### Scenario: Datos que la lista de changes no tiene
- **WHEN** el usuario ejecuta `specagile change list --long`
- **THEN** la salida de error también dice que el título y la cantidad de deltas de un change se obtienen con `specagile show <name> --type change --json`

#### Scenario: Grupo sin subcomando, o con uno que nunca existió
- **WHEN** el usuario ejecuta `specagile change`, `specagile change --help` o `specagile change archive add-login`
- **THEN** la salida de error nombra los tres reemplazos: `specagile list`, `specagile show` y `specagile validate`

#### Scenario: Inicializar con experimental
- **GIVEN** una carpeta sin proyecto
- **WHEN** el usuario ejecuta `specagile experimental --tool claude`
- **THEN** la salida de error nombra `specagile init --tools <ids>`
- **AND** no se crea ningún archivo ni carpeta

#### Scenario: Salida JSON
- **WHEN** un script ejecuta `specagile spec list --json`
- **THEN** la salida estándar es un solo documento JSON cuyo `status` tiene un diagnóstico con `code` igual a `command_removed`, y cuyo `fix` nombra `specagile list --specs`
- **AND** el comando termina con un código distinto de cero

### Requirement: La ayuda y el autocompletado ofrecen solo comandos disponibles
`specagile --help` y los scripts de autocompletado de bash, zsh, fish y PowerShell SHALL mostrar solo comandos que SpecAgile ofrece. `experimental`, `change` y `spec` SHALL quedar fuera del primer nivel. `change` SHALL seguir como subcomando de `specagile new`.

#### Scenario: Ayuda general
- **WHEN** el usuario ejecuta `specagile --help`
- **THEN** la lista de comandos no tiene `change`, `spec` ni `experimental`
- **AND** tiene `list`, `show`, `validate`, `new`, `view`, `templates`, `feedback` y `workset`

#### Scenario: Generar el autocompletado
- **WHEN** el usuario ejecuta `specagile completion generate` para cada shell soportada
- **THEN** el script no completa `specagile change` ni `specagile spec`
- **AND** completa `specagile new change`

### Requirement: Los comandos vigentes hacen lo que hacían los retirados
`specagile list`, `specagile show` y `specagile validate` SHALL permitir listar, mostrar y validar los changes y las specs de un proyecto, también cuando un change y una spec tienen el mismo nombre. SHALL usar la raíz del proyecto más cercana, desde la carpeta actual hacia arriba.

#### Scenario: Un change y una spec con el mismo nombre
- **GIVEN** un proyecto con `changes/auth/` y `specs/auth/spec.md`
- **WHEN** el usuario ejecuta `specagile show auth --type change` y `specagile show auth --type spec`
- **THEN** el primero muestra la propuesta y el segundo la spec
- **AND** `specagile validate auth` con cada `--type` valida solo ese ítem

#### Scenario: Ejecutar desde una subcarpeta
- **GIVEN** un proyecto con `specs/auth/spec.md` y la subcarpeta `packages/app/`
- **WHEN** un script ejecuta `specagile validate auth --type spec` desde `packages/app/`
- **THEN** valida la spec del proyecto y termina con código cero si es válida

#### Scenario: Ejecutar desde una subcarpeta en Windows
- **GIVEN** en Windows, un proyecto en `D:\repos\shop` con la subcarpeta `D:\repos\shop\packages\app`
- **WHEN** un script ejecuta `specagile list --specs --json` desde `D:\repos\shop\packages\app`
- **THEN** la salida lista las specs del proyecto y `root.path` es `D:\repos\shop`

#### Scenario: Obtener el título de un change
- **GIVEN** un change cuya propuesta empieza con `# Change: Add login by email`
- **WHEN** un script ejecuta `specagile show add-login --type change --json`
- **THEN** la salida tiene `title` igual a `Add login by email` y `deltaCount` con la cantidad de deltas

#### Scenario: Validar un change con errores en un script
- **GIVEN** un change sin deltas
- **WHEN** un script ejecuta `specagile validate add-login --type change --json`
- **THEN** `items[0].valid` es `false` y el comando termina con un código distinto de cero

### Requirement: Los mensajes sugieren solo comandos disponibles
Cada mensaje de la CLI que sugiere un comando SHALL nombrar uno que SpecAgile ofrece. Los avisos sobre los comandos retirados SHALL ser el único lugar que los nombra.

#### Scenario: Nombre ambiguo
- **GIVEN** un change y una spec llamados `auth`
- **WHEN** el usuario ejecuta `specagile show auth` o `specagile validate auth`
- **THEN** la salida de error sugiere repetir el comando con `--type change` o `--type spec`, y no nombra `specagile change` ni `specagile spec`

#### Scenario: Mostrar sin nombre y sin terminal
- **WHEN** el usuario ejecuta `specagile show` sin una terminal interactiva
- **THEN** la salida de error sugiere `specagile show <item>`, `specagile list` y `specagile list --specs`

#### Scenario: Change sin deltas
- **WHEN** el usuario ejecuta `specagile validate add-login --type change` sobre un change sin deltas
- **THEN** el error sugiere `specagile show <change-id> --type change --json --deltas-only` para ver los deltas que reconoció la CLI

### Requirement: Una sincronización con upstream no reincorpora los comandos retirados
OpenSpec conserva los tres comandos. Después de integrar un cambio de upstream, SpecAgile SHALL seguir sin ofrecerlos ni recomendarlos. Si la integración vuelve a registrar uno, o suma un mensaje, un skill o una entrada de autocompletado que lo nombra, la compilación o la suite de tests SHALL fallar y nombrarlo.

#### Scenario: Un merge vuelve a sumar un grupo
- **WHEN** al resolver un conflicto el mantenedor deja el grupo `spec` de upstream
- **THEN** la compilación o la suite de tests falla y nombra `spec`

#### Scenario: Upstream suma un mensaje que recomienda un comando retirado
- **WHEN** un cambio de upstream suma a la CLI un mensaje con `openspec change show` y el mantenedor lo adapta a `specagile change show`
- **THEN** la suite de tests falla e indica el archivo y la línea
