# Spec Delta

## MODIFIED Requirements

### Requirement: Los skills se instalan con nombres `sa-*`
SpecAgile SHALL instalar cada workflow como un skill con el nombre de esta tabla, tanto en la carpeta como en el campo `name` del `SKILL.md`: explore→`sa-explore`, propose→`sa-propose`, specify→`sa-specify`, plan→`sa-plan`, tasks→`sa-tasks`, apply→`sa-implement`, verify→`sa-audit`, archive→`sa-archive`, update→`sa-update-change`, sync→`sa-sync-specs`.

#### Scenario: Instalar el perfil core para Claude Code
- **WHEN** el usuario ejecuta `specagile init --tools claude` en un proyecto nuevo con el perfil `core`
- **THEN** existen `.agents/skills/sa-propose/SKILL.md`, `.agents/skills/sa-explore/SKILL.md`, `.agents/skills/sa-specify/SKILL.md`, `.agents/skills/sa-plan/SKILL.md`, `.agents/skills/sa-tasks/SKILL.md`, `.agents/skills/sa-implement/SKILL.md`, `.agents/skills/sa-audit/SKILL.md`, `.agents/skills/sa-update-change/SKILL.md`, `.agents/skills/sa-sync-specs/SKILL.md` y `.agents/skills/sa-archive/SKILL.md`, cada uno con el `name` igual al nombre de su carpeta
- **AND** `.claude/skills/` tiene una entrada con cada uno de esos nombres
- **AND** no se crea ninguna carpeta `openspec-*` ni `sa-verify`

#### Scenario: Instalar en Windows sin soporte de enlaces
- **WHEN** el usuario ejecuta `specagile init --tools claude` en Windows sin permiso para crear enlaces simbólicos
- **THEN** cada skill se copia en `.claude\skills\sa-<nombre>\SKILL.md` con el mismo nombre que su carpeta en `.agents\skills\`

#### Scenario: Instalar el workflow verify
- **GIVEN** un proyecto configurado para Claude Code y un perfil `custom` que incluye `verify`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** existe `.agents/skills/sa-audit/SKILL.md` con `name: sa-audit` y `.claude/skills/` tiene una entrada `sa-audit`
- **AND** no se crea ninguna carpeta `sa-verify`

#### Scenario: Los ids de workflow no cambian
- **WHEN** el usuario ejecuta `specagile config profile` y elige workflows
- **THEN** el selector y la configuración guardada usan los mismos ids que antes (`propose`, `apply`, `verify`, …), y elegir `apply` instala `sa-implement`
- **AND** el selector muestra `verify` como "Audit change", y elegirlo instala `sa-audit`

### Requirement: Las frases de activación usan `specagile`
La descripción de cada skill SHALL nombrar la frase de activación `specagile <verbo>` de su workflow y SHALL no nombrar frases `openspec <verbo>`. Los verbos son: explore, propose, specify, plan, tasks, implement, audit, archive, update change y sync.

#### Scenario: Activar implement por frase
- **WHEN** se genera `sa-implement/SKILL.md`
- **THEN** su descripción nombra la frase "specagile implement"

#### Scenario: Activar tasks por frase
- **WHEN** se genera `sa-tasks/SKILL.md`
- **THEN** su descripción nombra la frase "specagile tasks"

#### Scenario: Activar audit por frase
- **WHEN** se genera `sa-audit/SKILL.md`
- **THEN** su descripción nombra la frase "specagile audit"
- **AND** no nombra la frase "specagile verify"

#### Scenario: Distinguir el skill de update del comando `specagile update`
- **WHEN** se genera `sa-update-change/SKILL.md`
- **THEN** su descripción nombra la frase "specagile update change" y aclara que el comando de CLI `specagile update` es otra cosa

### Requirement: Nombres anteriores en una lista explícita
SpecAgile SHALL reconocer como nombres anteriores de OpenSpec solo los catorce de una lista fija: `openspec-explore`, `openspec-propose`, `openspec-specify`, `openspec-plan`, `openspec-apply-change`, `openspec-verify-change`, `openspec-archive-change`, `openspec-new-change`, `openspec-continue-change`, `openspec-ff-change`, `openspec-bulk-archive-change`, `openspec-onboard`, `openspec-update-change` y `openspec-sync-specs`. El workflow `tasks` no tiene nombre anterior.

#### Scenario: Los nombres de los workflows retirados siguen en la lista
- **GIVEN** el proyecto tiene `.agents/skills/openspec-ff-change/SKILL.md`, escrito por OpenSpec, y SpecAgile ya no instala un skill que lo reemplace
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** la CLI lo reconoce como un skill de OpenSpec: lo quita si no tiene cambios, o lo conserva y lo informa si el usuario lo editó

#### Scenario: Un skill del usuario con prefijo parecido no se toca
- **GIVEN** el proyecto tiene `.agents/skills/openspec-helpers/SKILL.md`, escrito por el usuario
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** `openspec-helpers` queda intacto y no se informa, porque no está en la lista

#### Scenario: Un skill `openspec-tasks` del usuario no se toca
- **GIVEN** el proyecto tiene `.agents/skills/openspec-tasks/SKILL.md`, escrito por el usuario
- **WHEN** el usuario ejecuta `specagile update` con el perfil `core`
- **THEN** `openspec-tasks` queda intacto y no se informa
- **AND** se instala `sa-tasks` junto a él

### Requirement: La migración quita los skills anteriores intactos
Después de instalar los `sa-*`, `specagile init` y `specagile update` SHALL quitar cada skill con nombre anterior cuyo `SKILL.md` sigue siendo texto generado por OpenSpec o por SpecAgile, con los enlaces que OpenSpec o SpecAgile crearon hacia él y las carpetas que queden vacías. Los demás archivos que el usuario dejó en esa carpeta SHALL conservarse.

#### Scenario: Copia compartida y enlace intactos
- **GIVEN** `.agents/skills/openspec-propose/SKILL.md` sin editar y `.claude/skills/openspec-propose` como enlace de OpenSpec hacia esa carpeta
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quitan la carpeta compartida y el enlace, y quedan `.agents/skills/sa-propose/` y `.claude/skills/sa-propose`

#### Scenario: Copias intactas en Windows
- **GIVEN** en Windows, `.claude\skills\openspec-propose\SKILL.md` es una copia sin editar escrita donde no se pudo crear un enlace
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita esa copia y su carpeta vacía, y queda `.claude\skills\sa-propose\`

#### Scenario: Skill de un workflow que el perfil ya no instala
- **GIVEN** `.agents/skills/openspec-update-change/SKILL.md` sin editar y un perfil que no incluye `update`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `openspec-update-change` y no se instala `sa-update-change`

#### Scenario: Skill de OpenSpec de un workflow retirado
- **GIVEN** `.agents/skills/openspec-onboard/SKILL.md` y `.agents/skills/openspec-new-change/SKILL.md` sin editar, como los instaló OpenSpec 2.4.1
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quitan los dos, la salida los nombra y no se instala ningún skill en su lugar

#### Scenario: Otros archivos del usuario en la carpeta
- **GIVEN** `.agents/skills/openspec-explore/` contiene un `SKILL.md` sin editar y un archivo `notes.md` del usuario
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `SKILL.md` y se conserva `notes.md`

#### Scenario: `sa-verify` intacto de SpecAgile 6.0.0
- **GIVEN** `.agents/skills/sa-verify/SKILL.md` sin editar, como lo instaló SpecAgile 6.0.0, `.claude/skills/sa-verify` como enlace hacia esa carpeta y un perfil que incluye `verify`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quitan la carpeta compartida y el enlace, y quedan `.agents/skills/sa-audit/` y `.claude/skills/sa-audit`
- **AND** la salida informa que se quitó `sa-verify`

#### Scenario: `sa-verify` intacto de una versión anterior de SpecAgile
- **GIVEN** `.agents/skills/sa-verify/SKILL.md` sin editar, como lo instaló SpecAgile 2.1.2, cuyo texto difiere del que instaló 6.0.0
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `sa-verify` como si fuera el de 6.0.0

#### Scenario: Copia de `sa-verify` intacta en Windows
- **GIVEN** en Windows, `.claude\skills\sa-verify\SKILL.md` es una copia sin editar escrita donde no se pudo crear un enlace
- **WHEN** el usuario ejecuta `specagile update` con un perfil que incluye `verify`
- **THEN** se quita esa copia y su carpeta vacía, y queda `.claude\skills\sa-audit\`

#### Scenario: `sa-verify` con un perfil sin verify
- **GIVEN** `.agents/skills/sa-verify/SKILL.md` sin editar y un perfil que no incluye `verify`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `sa-verify` y no se instala `sa-audit`

#### Scenario: `openspec-verify-change` de OpenSpec 2.1
- **GIVEN** `.agents/skills/openspec-verify-change/SKILL.md` sin editar, como lo instaló OpenSpec 2.1.1, y un perfil que incluye `verify`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `openspec-verify-change` y queda `.agents/skills/sa-audit/`

### Requirement: Los skills globales retiran `sa-verify`
Cuando `specagile init` o `specagile update` instalan o actualizan los skills globales, SHALL quitar `sa-verify` de las carpetas globales de skills, como quitan el skill de un workflow que el perfil ya no instala. Los skills globales con nombres `openspec-*` SHALL quedar intactos, porque son de una instalación de OpenSpec.

#### Scenario: Actualizar los skills globales de SpecAgile 6.0.0
- **GIVEN** SpecAgile 6.0.0 instaló los skills con alcance global, `~/.agents/skills/sa-verify/SKILL.md` incluido, y el perfil incluye `verify`
- **WHEN** el usuario ejecuta `specagile update` y se actualizan los skills globales
- **THEN** existe `~/.agents/skills/sa-audit/SKILL.md` y ya no existe `~/.agents/skills/sa-verify/`
- **AND** tampoco queda `sa-verify` en la carpeta global de skills de cada herramienta configurada

#### Scenario: `sa-verify` global que no se puede verificar
- **GIVEN** `~/.agents/skills/sa-verify/SKILL.md` fue editado, o la CLI no tiene registro de haberlo instalado
- **WHEN** se actualizan los skills globales
- **THEN** la CLI pide confirmación antes de quitarlo, o sin terminal termina con error y menciona `--force`, como con cualquier otro skill global
- **AND** la actualización no falla por no reconocer `sa-verify`

#### Scenario: Skills globales en Windows
- **GIVEN** en Windows existe `%USERPROFILE%\.agents\skills\sa-verify\SKILL.md`, instalado por SpecAgile 6.0.0
- **WHEN** el usuario ejecuta `specagile update` y se actualizan los skills globales
- **THEN** se quita `%USERPROFILE%\.agents\skills\sa-verify\` y queda `%USERPROFILE%\.agents\skills\sa-audit\` cuando el perfil incluye `verify`

#### Scenario: Skills globales de OpenSpec
- **GIVEN** `~/.agents/skills/openspec-verify-change/SKILL.md`, instalado por OpenSpec con alcance global
- **WHEN** el usuario ejecuta `specagile update` y se actualizan los skills globales
- **THEN** `openspec-verify-change` queda intacto
