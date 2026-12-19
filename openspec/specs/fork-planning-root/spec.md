# fork-planning-root Specification

## Purpose

Define de dónde sale la planificación que usa cada comando de SpecAgile: la carpeta actual o una de sus carpetas padre, como en un monorepo o un metarepo. SpecAgile no tiene stores: esta spec reemplaza lo que dicen de ellos las specs heredadas de upstream y define qué pasa con lo que un proyecto o una máquina todavía tengan de ellos.

## Requirements

### Requirement: La planificación está en la carpeta actual o en una carpeta padre
Los comandos SHALL usar la raíz de SpecAgile más cercana, desde la carpeta actual hacia arriba, aunque en el camino haya repositorios Git anidados. Ninguna opción, clave de configuración ni registro de la máquina SHALL llevar un comando a una planificación fuera de ese camino.

#### Scenario: Repo hijo dentro de un metarepo
- **GIVEN** un metarepo con `specagile/config.yaml` y `changes/add-login/`, y dentro `services/api/`, un repositorio Git propio sin `specagile/`
- **WHEN** el usuario ejecuta `specagile list` desde `services/api/src/`
- **THEN** la CLI lista `add-login`, de los changes del metarepo

#### Scenario: Crear un change desde un repo hijo
- **GIVEN** el mismo metarepo
- **WHEN** el usuario ejecuta `specagile new change add-logout` desde `services/api/`
- **THEN** el change queda en `changes/add-logout/` del metarepo
- **AND** no se crea `changes/` ni `specagile/` en `services/api/`

#### Scenario: Repo hijo con planificación propia
- **GIVEN** el mismo metarepo, con `services/web/` que tiene su propio `specagile/config.yaml` y su propio `changes/`
- **WHEN** el usuario ejecuta `specagile list` desde `services/web/`
- **THEN** la CLI lista los changes de `services/web/` y no los del metarepo

#### Scenario: Repo hijo en Windows
- **GIVEN** en Windows, un metarepo en `D:\repos\shop` y un repositorio Git hijo en `D:\repos\shop\services\api`
- **WHEN** el agente ejecuta `specagile list --json` desde `D:\repos\shop\services\api`
- **THEN** `root.path` es `D:\repos\shop`
- **AND** en macOS y Linux, con el metarepo en `/repos/shop`, `root.path` es `/repos/shop`

#### Scenario: Repo clonado solo
- **GIVEN** un clon de `api` fuera del metarepo, sin `specagile/` en esa carpeta ni en sus carpetas padre
- **WHEN** el agente ejecuta `specagile list --json` en ese clon
- **THEN** la salida informa `"root": null` con el diagnóstico `no_openspec_root`, que indica ejecutar `specagile init`
- **AND** la salida no menciona stores

### Requirement: `specagile store` explica que no hay stores
`specagile store`, con cualquier subcomando, argumento u opción, SHALL explicar que SpecAgile no tiene stores y que la planificación va en el repositorio o en un metarepo que lo contenga. SHALL terminar con un código distinto de cero sin leer ni cambiar nada. La ayuda y el autocompletado de shell SHALL no ofrecer ese comando.

#### Scenario: Ejecutar un subcomando de stores
- **WHEN** el usuario ejecuta `specagile store setup team --path ./team`
- **THEN** la salida de error explica que SpecAgile no tiene stores y cómo planificar en un metarepo
- **AND** el comando termina con un código distinto de cero y no crea `./team`

#### Scenario: Salida JSON
- **WHEN** un agente ejecuta `specagile store list --json`
- **THEN** la salida estándar es un solo documento JSON cuyo `status` tiene un diagnóstico con código `stores_not_supported`
- **AND** el comando termina con un código distinto de cero

#### Scenario: Ayuda y autocompletado
- **WHEN** el usuario ejecuta `specagile --help` o genera el autocompletado de su shell
- **THEN** no aparecen el comando `store` ni la opción `--store`

### Requirement: `--store` se rechaza sin usar otra raíz
Los comandos que aceptaban `--store <id>` SHALL rechazarla con un error que explica que SpecAgile no tiene stores, sin leer ni escribir la planificación de la carpeta actual en su lugar. `--store-path` SHALL rechazarse igual. Con `--json`, el error SHALL salir como diagnóstico con código `stores_not_supported`.

#### Scenario: Crear un change con `--store`
- **GIVEN** un proyecto con planificación propia
- **WHEN** el usuario ejecuta `specagile new change add-login --store team`
- **THEN** el comando falla explicando que SpecAgile no tiene stores e indica repetirlo sin `--store`
- **AND** no existe `changes/add-login/`

#### Scenario: Un skill anterior pasa `--store`
- **GIVEN** un proyecto con los skills de SpecAgile 7.2.0, que todavía mencionan `--store`
- **WHEN** el agente ejecuta `specagile status --change add-login --store team --json`
- **THEN** la salida es un solo documento JSON con `"root": null` o sin `root`, y un diagnóstico `stores_not_supported` cuya corrección indica repetir el comando sin `--store`
- **AND** el comando termina con un código distinto de cero

#### Scenario: Mostrar un ítem con `--store`
- **WHEN** el usuario ejecuta `specagile show add-login --store team`
- **THEN** el error habla de los stores, no de una cantidad de argumentos inesperada

### Requirement: Un repo que solo apunta a un store se detiene
Cuando la raíz más cercana tiene `store:` en su config y no tiene `specs/` ni `changes/`, los comandos que usan la planificación y `specagile init` SHALL fallar sin escribir nada. El error SHALL nombrar el archivo de config y las dos salidas: planificar en ese repo quitando la línea `store:`, o trabajar dentro de un metarepo que tenga la planificación. Vale para cualquier valor de `store:`.

#### Scenario: Crear un change en un repo que apuntaba a un store
- **GIVEN** un repo cuyo único contenido de planificación es `specagile/config.yaml` con `store: team`
- **WHEN** el usuario ejecuta `specagile new change add-login`
- **THEN** el comando falla con un mensaje que nombra `specagile/config.yaml` de ese repo, con el separador de la plataforma
- **AND** no se crea `changes/`

#### Scenario: Declaración de un checkout dedicado
- **GIVEN** un repo cuya config declara `store: { id: team, checkout: dedicated }`, con un binding en `specagile/.local/`
- **WHEN** un agente ejecuta `specagile status --json`
- **THEN** la salida tiene un diagnóstico `stores_not_supported` y el comando termina con un código distinto de cero
- **AND** `specagile/.local/` queda como estaba

#### Scenario: El repo está dentro de un metarepo
- **GIVEN** un metarepo con planificación y dentro un repo hijo con `specagile/config.yaml` que solo tiene `store: team`
- **WHEN** el usuario ejecuta `specagile list` desde el repo hijo
- **THEN** el comando falla e indica que, para usar la planificación del metarepo, hay que quitar el `specagile/` del repo hijo

#### Scenario: Inicializar con el layout anterior
- **GIVEN** un repo cuyo único contenido de planificación es `openspec/config.yaml` con `store: team`
- **WHEN** el usuario ejecuta `specagile init --tools claude`
- **THEN** la config queda en `specagile/config.yaml`, con su contenido, y el comando falla con la misma explicación
- **AND** no se instala ningún skill ni se crean `specs/` o `changes/`

#### Scenario: Quitar la línea
- **GIVEN** un repo cuyo `specagile/config.yaml` tiene `schema: spec-driven` y `store: team`
- **WHEN** el usuario quita la línea `store:` y ejecuta `specagile new change add-login`
- **THEN** el change queda en `changes/add-login/` de ese repo

#### Scenario: Actualizar los skills
- **GIVEN** un repo que solo apunta a un store y tiene instalados los skills `sa-*`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** los skills se actualizan y `specagile/config.yaml` queda como estaba

### Requirement: Las claves de stores en un proyecto con planificación se ignoran con un aviso
En un proyecto que tiene `specs/` o `changes/`, SpecAgile SHALL ignorar `store:`, y en cualquier proyecto SHALL ignorar `references:`. SHALL avisarlo por la salida de error, una vez por comando y por clave, con el archivo que hay que editar. El resto de la config SHALL seguir aplicándose.

#### Scenario: `store:` junto a una planificación propia
- **GIVEN** un proyecto con `changes/add-login/` cuya config tiene `store: team` y `context`
- **WHEN** el usuario ejecuta `specagile instructions proposal --change add-login`
- **THEN** la salida de error avisa que `store:` se ignora y nombra el archivo de config
- **AND** las instrucciones incluyen el `context` del proyecto

#### Scenario: `references:` en la config
- **GIVEN** un proyecto cuya config tiene `references: [team]`
- **WHEN** un agente ejecuta `specagile instructions proposal --change add-login --json`
- **THEN** la salida estándar es un solo documento JSON sin `references`
- **AND** la salida de error avisa que `references:` ya no se usa

#### Scenario: `doctor` informa las claves
- **GIVEN** un proyecto con `changes/`, cuya config tiene `store: team` y `references: [team]`
- **WHEN** el usuario ejecuta `specagile doctor --json`
- **THEN** `status` tiene un aviso para cada clave, cuya corrección indica quitarla
- **AND** el comando termina con código cero

### Requirement: `defaultStore` no elige una planificación
`specagile config set defaultStore <id>` SHALL rechazarse como una clave desconocida. Si la configuración global todavía tiene `defaultStore`, un comando sin raíz en la carpeta actual ni en sus carpetas padre SHALL fallar con la indicación de ejecutar `specagile config unset defaultStore`, sin crear nada en esa carpeta. Con una raíz, la clave SHALL no tener efecto.

#### Scenario: Sin raíz y con la clave guardada
- **GIVEN** la configuración global tiene `defaultStore: team`
- **WHEN** el usuario ejecuta `specagile new change add-login` en una carpeta sin proyecto
- **THEN** el comando falla e indica `specagile config unset defaultStore`
- **AND** no se crea `changes/` en esa carpeta

#### Scenario: Quitar la clave
- **GIVEN** la configuración global tiene `defaultStore: team`
- **WHEN** el usuario ejecuta `specagile config unset defaultStore`
- **THEN** la configuración global ya no tiene esa clave y el comando termina con código cero

#### Scenario: Dentro de un proyecto
- **GIVEN** la configuración global tiene `defaultStore: team`
- **WHEN** el usuario ejecuta `specagile list` en un proyecto con planificación
- **THEN** la CLI lista los changes del proyecto sin mencionar `defaultStore`

### Requirement: `context` y `doctor` describen una sola raíz
`specagile context` SHALL informar la raíz que usan los comandos, y `specagile doctor` su estado y los avisos de su config. Con `--json`, `context` SHALL devolver `root` y `status`, y `doctor` SHALL devolver `root` con `healthy` y `status`, y un `status` general. Ninguno SHALL incluir datos de stores.

#### Scenario: Contexto para un agente
- **WHEN** un agente ejecuta `specagile context --json` en un proyecto
- **THEN** `root` tiene `path`, `source` y `role`
- **AND** la salida no tiene `members`, `store_id` ni `binding`

#### Scenario: Contexto sin proyecto
- **WHEN** un agente ejecuta `specagile context --json` en una carpeta sin proyecto
- **THEN** la salida informa `"root": null` con el diagnóstico `no_openspec_root` y el comando termina con un código distinto de cero

#### Scenario: Salud de la raíz
- **GIVEN** un proyecto en el que `changes` es un archivo, no una carpeta
- **WHEN** el usuario ejecuta `specagile doctor`
- **THEN** la salida marca la raíz como no saludable y nombra `changes/`
- **AND** no hay secciones de store ni de referencias

### Requirement: Los skills y las instrucciones no mencionan stores
Los `SKILL.md` generados, los archivos `references/` del router, la distribución `skills/` y las instrucciones del esquema `spec-driven` SHALL no mencionar stores, `--store` ni `defaultStore`. Los skills SHALL conservar el chequeo del proyecto, con la planificación de la carpeta actual o de una carpeta padre.

#### Scenario: Generar los skills
- **WHEN** se genera cada skill de SpecAgile, con sus archivos `references/`
- **THEN** ninguno contiene "store" como palabra, `--store` ni `defaultStore`
- **AND** cada skill que escribe planificación sigue indicando comprobar el proyecto antes del primer paso que escribe

#### Scenario: Instrucciones de specs
- **WHEN** un agente ejecuta `specagile instructions specs --change add-login --json`
- **THEN** la instrucción ubica las specs vivas en `<planningHome.root>/specs/` y no menciona stores

#### Scenario: Actualizar un proyecto con skills de 7.2.0
- **GIVEN** un proyecto con los skills que instaló SpecAgile 7.2.0, sin editar
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** los skills quedan sin menciones a stores

#### Scenario: Migrar skills de OpenSpec
- **GIVEN** un proyecto con `openspec-propose` tal como lo escribió OpenSpec 2.4.1, que menciona `--store`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** `openspec-propose` se reconoce como texto de OpenSpec sin editar y se quita, y queda `sa-propose`

### Requirement: Un repositorio que era un store funciona como un proyecto
Un repositorio creado con `specagile store setup` SHALL funcionar como cualquier proyecto cuando los comandos se ejecutan en su carpeta o en una subcarpeta. SpecAgile SHALL no borrar ni modificar su carpeta `.openspec-store/`, ni los registros de stores de la máquina, ni los bindings en `specagile/.local/`.

#### Scenario: Convertir un store en metarepo
- **GIVEN** un repositorio `team` creado con `specagile store setup`, con `specs/`, `changes/add-login/`, `specagile/config.yaml` y `.openspec-store/store.yaml`
- **WHEN** el usuario clona `api` en `team/api/` y ejecuta `specagile list` desde ahí
- **THEN** la CLI lista `add-login`
- **AND** `.openspec-store/store.yaml` queda como estaba

#### Scenario: Registro existente en la máquina
- **GIVEN** la carpeta de datos global de SpecAgile tiene un registro de stores de una versión anterior
- **WHEN** el usuario ejecuta `specagile init`, `specagile update` o `specagile list`
- **THEN** el registro queda con su contenido y la salida no lo menciona

#### Scenario: Stores de OpenSpec en la carpeta personal
- **GIVEN** la carpeta personal tiene `openspec/specs/` y `openspec/team/`, que son stores de OpenSpec, cada uno con su `.openspec-store/store.yaml`
- **WHEN** el usuario ejecuta `specagile list` desde una carpeta de su carpeta personal que no es un proyecto
- **THEN** la CLI no toma la carpeta personal como raíz ni pide migrarla
