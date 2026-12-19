# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Presets, acciones y checkouts dedicados usan el layout de SpecAgile`
- TO: `### Requirement: Presets y acciones de ciclo de vida usan el layout de SpecAgile`

## MODIFIED Requirements

### Requirement: Presets y acciones de ciclo de vida usan el layout de SpecAgile
Los presets (`presets:`) y las acciones de ciclo de vida (`lifecycle:`) SHALL leerse y escribirse en `specagile/config.yaml` del proyecto. El preset de un change SHALL guardarse como `preset:` en `.specagile.yaml`, y SHALL leerse también de un `.openspec.yaml` que el change todavía tenga. Las colecciones de presets descargadas SHALL guardarse en la carpeta de datos `specagile`. Los mensajes de esos comandos SHALL nombrar `specagile` y `specagile/config.yaml`.

#### Scenario: Vincular un preset y crear un change con él
- **WHEN** el usuario corre `specagile preset add strict-tdd ../presets` y luego `specagile new change add-login`
- **THEN** `specagile/config.yaml` lista el preset bajo `presets:`
- **AND** `changes/add-login/.specagile.yaml` tiene `preset: strict-tdd`
- **AND** `specagile status --change add-login` y `specagile instructions` usan el esquema, las reglas y las acciones del preset

#### Scenario: Un change anterior con `.openspec.yaml`
- **WHEN** un change tiene solo `.openspec.yaml` con `preset: strict-tdd`
- **THEN** `specagile status` resuelve el esquema del preset

#### Scenario: `--store` desde un proyecto con el layout anterior
- **WHEN** el usuario corre un comando con `--store <id>` desde un proyecto que todavía tiene `openspec/`
- **THEN** el comando falla explicando que SpecAgile no tiene stores, sin pedir la migración
- **AND** los archivos del proyecto quedan como estaban

### Requirement: Migración del layout anterior
Cuando la raíz tiene el layout anterior (`openspec/` con config, `specs/` o `changes/`) y no es raíz del layout nuevo, `specagile update` y `specagile init` SHALL moverlo al layout nuevo antes de cualquier otro cambio en el proyecto: `openspec/specs/` a `specs/`, `openspec/changes/` a `changes/` y cada otra entrada de `openspec/` a `specagile/`, sin cambiar el contenido de los archivos. Luego SHALL quitar el `openspec/` vacío e informar cada movimiento.

#### Scenario: Migrar un proyecto existente
- **GIVEN** un proyecto creado con `openspec init` o con SpecAgile 2.1, con `openspec/config.yaml`, `openspec/specs/auth/spec.md`, `openspec/changes/add-login/proposal.md` y `openspec/changes/archive/2026-01-10-setup/`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** existen `specagile/config.yaml`, `specs/auth/spec.md`, `changes/add-login/proposal.md` y `changes/archive/2026-01-10-setup/`, con el mismo contenido que antes
- **AND** no existe `openspec/`
- **AND** la salida informa cada carpeta y archivo que movió, con su ruta anterior y la nueva

#### Scenario: El resto de `openspec/` pasa a `specagile/`
- **GIVEN** un proyecto con el layout anterior que además tiene `openspec/schemas/my-flow/schema.yaml` y `openspec/explorations/notes.md`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** existen `specagile/schemas/my-flow/schema.yaml` y `specagile/explorations/notes.md`
- **AND** `specagile schemas` sigue listando `my-flow` como esquema del proyecto

#### Scenario: Migrar con `specagile init`
- **GIVEN** un proyecto con el layout anterior
- **WHEN** el usuario ejecuta `specagile init --tools claude`
- **THEN** el proyecto queda migrado igual que con `specagile update` y la inicialización sigue sobre el layout nuevo

#### Scenario: Un repo que declara un store
- **GIVEN** un repo cuyo único contenido de planificación es `openspec/config.yaml` con `store: team`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** queda `specagile/config.yaml` con `store: team`
- **AND** `specagile list` en ese repo falla con la explicación de que SpecAgile no tiene stores (ver `fork-planning-root`)

#### Scenario: Migrar en Windows
- **GIVEN** en Windows, un proyecto con `openspec\specs\identity\user-auth\spec.md` y `openspec\changes\add-login\`
- **WHEN** el usuario ejecuta `specagile update` desde PowerShell o cmd
- **THEN** quedan `specs\identity\user-auth\spec.md` y `changes\add-login\`, y no queda `openspec\`

### Requirement: Los nombres internos y las ubicaciones fuera del proyecto no cambian
SpecAgile SHALL conservar el nombre de la marca de skills compartidos (`.agents/skills/.openspec-target`) y SHALL dejar como está una carpeta `.openspec-store/` que un repositorio tenga de cuando era un store. Las carpetas globales de configuración y de datos son las de SpecAgile (ver `fork-global-folders`), y los metadatos de cada change están en `.specagile.yaml`.

#### Scenario: Un change migrado conserva sus metadatos
- **GIVEN** un change `add-login` con `openspec/changes/add-login/.openspec.yaml` que declara `skip_specs: true`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** existe `changes/add-login/.specagile.yaml` con `skip_specs: true`
- **AND** no existen `changes/add-login/.openspec.yaml` ni `openspec/`

#### Scenario: Un store conserva sus metadatos
- **GIVEN** un repositorio que era un store, con el layout nuevo y `.openspec-store/store.yaml`
- **WHEN** el usuario ejecuta `specagile update` en su carpeta
- **THEN** `.openspec-store/store.yaml` queda con su nombre y su contenido

#### Scenario: Ubicación sugerida para un store
- **WHEN** el usuario ejecuta `specagile store setup team` sin `--path` en una terminal interactiva
- **THEN** la CLI no pregunta ni sugiere una carpeta: explica que SpecAgile no tiene stores y termina con un código distinto de cero

### Requirement: Metadatos del change en `.specagile.yaml`
`specagile new change` SHALL guardar los metadatos del change nuevo en `.specagile.yaml`, dentro de la carpeta del change, con `schema` y `created` como hasta ahora. La salida de `specagile new change --json` SHALL nombrar ese archivo en `metadataPath`.

#### Scenario: Crear un change
- **WHEN** el usuario ejecuta `specagile new change add-login` en un proyecto con el layout nuevo
- **THEN** existe `changes/add-login/.specagile.yaml` con `schema: spec-driven` y la fecha de creación en `created`
- **AND** no existe `changes/add-login/.openspec.yaml`

#### Scenario: Crear un change desde un skill
- **WHEN** el usuario ejecuta `/sa-specify` en Claude Code con el pedido de una capacidad nueva
- **THEN** el change queda con `proposal.md`, sus specs delta y `.specagile.yaml`

#### Scenario: Ruta de los metadatos en la salida JSON
- **WHEN** el agente ejecuta `specagile new change add-login --json`
- **THEN** `metadataPath` es la ruta absoluta de `.specagile.yaml` dentro de `changes/add-login/`
- **AND** en Windows la ruta usa `\` (`…\changes\add-login\.specagile.yaml`) y en macOS y Linux usa `/` (`…/changes/add-login/.specagile.yaml`)

#### Scenario: Crear un change en un store
- **GIVEN** un repositorio que era un store, con su planificación y `.openspec-store/store.yaml`
- **WHEN** el usuario ejecuta `specagile new change add-login` en su carpeta
- **THEN** existe `changes/add-login/.specagile.yaml` en ese repositorio

### Requirement: Los changes con `.openspec.yaml` siguen funcionando
En un change que no tiene `.specagile.yaml`, la CLI SHALL leer los metadatos de `.openspec.yaml` con el mismo efecto: el esquema, `skip_specs`, `retire_capabilities`, `initiative` y las claves `x-`. Vale para los changes activos y archivados, creados con OpenSpec o con SpecAgile 4.0.0 o anterior.

#### Scenario: Esquema de un change sin migrar
- **GIVEN** un change `add-login` con `changes/add-login/.openspec.yaml` que declara `schema: my-flow`, y `specagile/config.yaml` con `schema: spec-driven`
- **WHEN** el usuario ejecuta `specagile status --change add-login`
- **THEN** el estado usa el esquema `my-flow`

#### Scenario: `skip_specs` en un change sin migrar
- **GIVEN** un change `update-docs` sin specs delta, con `changes/update-docs/.openspec.yaml` que declara `schema: spec-driven` y `skip_specs: true`
- **WHEN** el usuario ejecuta `specagile validate update-docs`
- **THEN** la validación acepta el change sin deltas, igual que con `.specagile.yaml`

#### Scenario: `retire_capabilities` en un change sin migrar
- **GIVEN** un change `remove-legacy-auth` cuyo delta quita el último requisito de la capacidad `legacy-auth`, con `.openspec.yaml` que declara `retire_capabilities: true`
- **WHEN** el usuario archiva el change
- **THEN** la spec viva `specs/legacy-auth/spec.md` se retira igual que con `.specagile.yaml`

#### Scenario: Un change de un store sin migrar
- **GIVEN** un repositorio que era un store, con `changes/add-login/.openspec.yaml` que declara `schema: my-flow`
- **WHEN** el usuario ejecuta `specagile status --change add-login` en su carpeta
- **THEN** el estado usa el esquema `my-flow`

### Requirement: Migración de los metadatos de los changes activos
`specagile update` y `specagile init` SHALL renombrar `.openspec.yaml` a `.specagile.yaml` en cada change activo de la raíz (cada carpeta directamente bajo `changes/`, salvo `changes/archive/`), sin cambiar su contenido, e informar cada archivo renombrado. SHALL hacerlo después de mover el layout anterior, en la misma ejecución. Los changes archivados conservan su `.openspec.yaml`.

#### Scenario: Migrar un proyecto creado con SpecAgile 4.0.0
- **GIVEN** un proyecto con el layout nuevo y `changes/add-login/.openspec.yaml` que declara `skip_specs: true`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** existe `changes/add-login/.specagile.yaml` con el mismo contenido que tenía `.openspec.yaml`
- **AND** no existe `changes/add-login/.openspec.yaml`
- **AND** la salida informa `changes/add-login/.openspec.yaml → changes/add-login/.specagile.yaml`

#### Scenario: Migrar con `specagile init`
- **GIVEN** un proyecto con el layout nuevo y `changes/add-login/.openspec.yaml`
- **WHEN** el usuario ejecuta `specagile init --tools claude`
- **THEN** el change queda con `.specagile.yaml`, igual que con `specagile update`

#### Scenario: Los changes archivados no se renombran
- **GIVEN** un proyecto con `changes/archive/2026-01-10-setup/.openspec.yaml`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** `changes/archive/2026-01-10-setup/.openspec.yaml` queda con su nombre y su contenido

#### Scenario: Migrar un store
- **GIVEN** un repositorio que era un store, con el layout nuevo y `changes/add-login/.openspec.yaml`
- **WHEN** el usuario ejecuta `specagile update` en su carpeta
- **THEN** queda `changes/add-login/.specagile.yaml`, igual que en cualquier proyecto

#### Scenario: Migrar en Windows
- **GIVEN** en Windows, un proyecto con `changes\add-login\.openspec.yaml`
- **WHEN** el usuario ejecuta `specagile update` desde PowerShell o cmd
- **THEN** queda `changes\add-login\.specagile.yaml` y no queda `changes\add-login\.openspec.yaml`
- **AND** la salida nombra los archivos con `/`, igual que en macOS y Linux: `changes/add-login/.openspec.yaml → changes/add-login/.specagile.yaml`

## REMOVED Requirements

### Requirement: Los stores usan el mismo layout
**Reason**: SpecAgile deja de tener stores: se orienta a monorepos y metarepos, donde el repositorio que contiene a los demás ya versiona la planificación.
**Migration**: Un store existente ya tiene el layout de un proyecto. Usarlo como metarepo (clonar dentro los repos de código) o mover sus `specs/` y `changes/` al repo de código. Uno que todavía tenga `openspec/` se migra con `specagile update` en su carpeta, como cualquier proyecto. Ver `fork-planning-root`.
