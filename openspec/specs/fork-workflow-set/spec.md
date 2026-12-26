# fork-workflow-set Specification

## Purpose

Define qué workflows ofrece SpecAgile para sus flujos corto y largo, y qué hace con lo que quedó de los que retiró: skills instalados en proyectos o en la máquina, perfiles guardados y archivos de comandos de chat.

## Requirements

### Requirement: SpecAgile ofrece diez workflows y el router
SpecAgile SHALL ofrecer estos diez workflows: `explore`, `propose`, `specify`, `plan`, `tasks`, `apply`, `verify`, `update`, `sync` y `archive`, y el router `specagile`. El perfil `core` SHALL instalarlos todos, y el selector de perfil y la distribución de skills del repositorio SHALL contener solo esos.

#### Scenario: Instalar el perfil core
- **WHEN** el usuario ejecuta `specagile init --tools claude --scope project` con el perfil `core`
- **THEN** `.agents/skills/` tiene los skills del flujo corto (`sa-explore`, `sa-propose`, `sa-implement`, `sa-audit`, `sa-archive`), los del flujo largo (`sa-specify`, `sa-plan`, `sa-tasks`), `sa-update-change`, `sa-sync-specs` y `specagile`
- **AND** no tiene ningún otro skill de SpecAgile

#### Scenario: Elegir workflows en el selector
- **WHEN** el usuario ejecuta `specagile config profile` y elige configurar los workflows
- **THEN** el selector muestra los diez workflows, y no muestra "New change", "Continue change", "Fast-forward", "Bulk archive" ni "Onboard"

#### Scenario: No se anuncian workflows que faltan con el perfil core
- **WHEN** `specagile init` o `specagile update` terminan con el perfil `core`
- **THEN** la salida no dice que haya más workflows disponibles

#### Scenario: Distribución de skills del repositorio
- **WHEN** el mantenedor regenera la carpeta `skills/`, de donde instala `npx skills add dariopalminio/specagile`
- **THEN** la carpeta contiene los diez skills `sa-*` y `specagile`, y ninguno de los retirados

### Requirement: Los skills retirados se quitan del proyecto
Cuando `specagile init` o `specagile update` instalan o actualizan los skills de un proyecto, SHALL quitar los cinco retirados: `sa-new-change`, `sa-continue-change`, `sa-ff-change`, `sa-bulk-archive-change` y `sa-onboard`. SHALL buscarlos por esos nombres exactos, en la copia compartida y en la carpeta de cada herramienta, y quitarlos como quitan el skill de un workflow que el perfil no incluye. La salida SHALL nombrar los que quitó.

#### Scenario: Proyecto con un perfil custom de una versión anterior
- **GIVEN** SpecAgile 8.0.1 instaló `.agents/skills/sa-new-change/` y `.agents/skills/sa-ff-change/`, con sus enlaces en `.claude/skills/`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quitan las dos carpetas y los dos enlaces
- **AND** la salida nombra `sa-new-change` y `sa-ff-change` y dice que SpecAgile ya no los incluye
- **AND** los demás skills del perfil quedan instalados

#### Scenario: Todo lo demás está al día
- **GIVEN** los skills del perfil ya son los de esta versión y además existe `.agents/skills/sa-onboard/`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `sa-onboard`
- **AND** una segunda ejecución no cambia ningún archivo ni vuelve a nombrarlo

#### Scenario: Copia en la carpeta de la herramienta en Windows
- **GIVEN** en Windows, `.claude\skills\sa-continue-change\SKILL.md` es una copia, porque no se pudo crear un enlace
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita `.claude\skills\sa-continue-change\` junto con `.agents\skills\sa-continue-change\`

#### Scenario: El proyecto solo tiene skills retirados
- **GIVEN** un proyecto cuyos únicos skills de SpecAgile son `.agents/skills/sa-new-change/` y su enlace en `.claude/skills/`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** la CLI reconoce Claude Code como configurada, instala los skills del perfil y quita `sa-new-change`

#### Scenario: Skill retirado con cambios del usuario
- **GIVEN** el usuario editó `.agents/skills/sa-ff-change/SKILL.md`
- **WHEN** ejecuta `specagile update`
- **THEN** se quita, igual que el skill de cualquier workflow que el perfil deja de incluir, y la salida lo nombra

#### Scenario: Skills del usuario con nombres parecidos
- **GIVEN** el proyecto tiene `.agents/skills/sa-new-change-log/SKILL.md` y `.agents/skills/sa-onboarding/SKILL.md`, escritos por el usuario
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** los dos quedan intactos y la salida no los nombra

#### Scenario: Simular la actualización
- **GIVEN** un proyecto con `.agents/skills/sa-bulk-archive-change/SKILL.md`
- **WHEN** el usuario ejecuta `specagile update --dry-run`
- **THEN** el plan informa que `sa-bulk-archive-change` se quitaría y el archivo sigue en su lugar

### Requirement: Los skills retirados se quitan de las carpetas globales
Cuando `specagile init` o `specagile update` instalan o actualizan los skills globales, SHALL quitar los cinco skills retirados, buscados por su nombre exacto, de `~/.agents/skills/` y de la carpeta global de cada herramienta. Uno con cambios del usuario, o que no se pueda verificar, SHALL quitarse solo con su confirmación o con `--force`. La salida SHALL decir que SpecAgile ya no los incluye, sin sugerir agregarlos al perfil.

#### Scenario: Skill global sin cambios
- **GIVEN** SpecAgile 8.0.1 instaló `sa-onboard` con alcance global y el usuario no lo editó
- **WHEN** se actualizan los skills globales
- **THEN** ya no existe `~/.agents/skills/sa-onboard/` ni `sa-onboard` en la carpeta global de ninguna herramienta, y no se pide confirmación
- **AND** la salida nombra `sa-onboard` y no sugiere `specagile config profile` para conservarlo

#### Scenario: Skill global editado, en una terminal
- **GIVEN** el usuario editó `~/.agents/skills/sa-ff-change/SKILL.md`
- **WHEN** ejecuta `specagile update` en una terminal
- **THEN** la CLI lo nombra y pide confirmación antes de quitarlo
- **AND** si el usuario no confirma, los skills globales quedan como estaban

#### Scenario: Skill global editado, sin terminal
- **GIVEN** el usuario editó `~/.agents/skills/sa-ff-change/SKILL.md`
- **WHEN** `specagile update` se ejecuta sin terminal
- **THEN** termina con error, nombra el skill, deja los skills globales como estaban y menciona `--force`

#### Scenario: Skills globales en Windows
- **GIVEN** en Windows existe `%USERPROFILE%\.agents\skills\sa-new-change\SKILL.md`, instalado por SpecAgile 8.0.1 y sin editar
- **WHEN** se actualizan los skills globales
- **THEN** se quita `%USERPROFILE%\.agents\skills\sa-new-change\` y quedan los demás skills del perfil

#### Scenario: Skill global de OpenSpec
- **GIVEN** `~/.agents/skills/openspec-onboard/SKILL.md`, instalado por OpenSpec con alcance global
- **WHEN** se actualizan los skills globales de SpecAgile
- **THEN** `openspec-onboard` queda intacto

### Requirement: Un perfil custom con workflows retirados sigue funcionando
Cuando el perfil `custom` guardado incluye `new`, `continue`, `ff`, `bulk-archive` u `onboard`, `specagile init` y `specagile update` SHALL instalar los demás workflows del perfil e ignorar esos. SHALL mostrar una nota que los nombra y dice qué usar en lugar de cada uno, y SHALL dejar sin cambios la configuración guardada. Si el perfil solo tiene workflows retirados, SHALL regir el conjunto `core`.

#### Scenario: Perfil con parte de los workflows retirados
- **GIVEN** un perfil `custom` guardado con `explore`, `new`, `apply` y `archive`
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** quedan instalados `sa-explore`, `sa-implement`, `sa-sync-specs`, `sa-archive` y `specagile`
- **AND** la salida dice que `new` ya no existe y que se use `sa-specify` o `sa-propose`
- **AND** el perfil guardado sigue teniendo `explore`, `new`, `apply` y `archive`

#### Scenario: Perfil solo con workflows retirados
- **GIVEN** un perfil `custom` guardado con `new` y `continue`
- **WHEN** el usuario ejecuta `specagile update` en un proyecto con esos dos skills
- **THEN** quedan instalados los skills del perfil `core`, y no los dos retirados
- **AND** la salida nombra `new` y `continue`, y dice que se usa el conjunto `core`

#### Scenario: Perfil sin workflows retirados
- **GIVEN** el perfil `core`, o un perfil `custom` sin ninguno de los cinco
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** la salida no muestra la nota

#### Scenario: Simular con un perfil que tiene workflows retirados
- **GIVEN** un perfil `custom` guardado con `propose`, `ff` y `apply`
- **WHEN** el usuario ejecuta `specagile update --dry-run`
- **THEN** el plan incluye la nota sobre `ff`, y no incluye instalar `sa-ff-change` ni cambiar la configuración

### Requirement: Guardar el perfil deja solo workflows vigentes
Al confirmar una selección en `specagile config profile`, la configuración guardada SHALL contener solo workflows que SpecAgile ofrece, aunque el usuario no cambie la selección que muestra el selector.

#### Scenario: Confirmar sin cambiar la selección
- **GIVEN** un perfil `custom` guardado con `explore`, `new` y `apply`
- **WHEN** el usuario ejecuta `specagile config profile`, elige configurar los workflows y confirma `explore` y `apply`, que ya estaban marcados
- **THEN** el perfil guardado queda con `explore` y `apply`, y la salida informa que se quitó `new`
- **AND** el siguiente `specagile update` no muestra la nota sobre workflows retirados

#### Scenario: Salir sin configurar
- **GIVEN** un perfil `custom` guardado con `explore`, `new` y `apply`
- **WHEN** el usuario ejecuta `specagile config profile` y elige conservar la configuración actual
- **THEN** el perfil guardado no cambia

### Requirement: Los comandos de chat de OpenSpec 1.x se siguen limpiando
`specagile init` y `specagile update` SHALL seguir quitando los archivos `/opsx:new`, `/opsx:continue`, `/opsx:ff`, `/opsx:bulk-archive` y `/opsx:onboard` que generó OpenSpec 1.x, con las mismas reglas que los demás `/opsx:*`: los que no tienen cambios se quitan, y los editados se conservan y se informan.

#### Scenario: Comando sin editar
- **GIVEN** `.claude/commands/opsx/bulk-archive.md` como lo generó OpenSpec 1.x
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita el archivo, y no se instala ningún skill en su lugar

#### Scenario: Comando editado
- **GIVEN** el usuario editó `.claude/commands/opsx/ff.md`
- **WHEN** ejecuta `specagile update`
- **THEN** el archivo queda sin cambios y la salida lo informa como conservado

#### Scenario: Comando sin editar en Windows
- **GIVEN** en Windows, `.claude\commands\opsx\new.md` como lo generó OpenSpec 1.x, con finales de línea CRLF
- **WHEN** el usuario ejecuta `specagile update`
- **THEN** se quita el archivo

#### Scenario: Prompts globales de Codex
- **GIVEN** `~/.codex/prompts/opsx-onboard.md` y `~/.codex/prompts/opsx-bulk-archive.md` sin editar, y un proyecto con Codex configurado y el perfil `core`
- **WHEN** el usuario ejecuta `specagile update --force`
- **THEN** se quitan los dos archivos, y la salida no los informa como prompts sin reemplazo

### Requirement: Los textos nombran solo workflows vigentes
Los skills instalados, el router `specagile` y las sugerencias de `specagile init` y `specagile update` SHALL nombrar solo workflows que SpecAgile ofrece. La nota y los avisos sobre los workflows retirados son la única excepción.

#### Scenario: Tabla del router
- **WHEN** se instala el skill `specagile`
- **THEN** su tabla lleva a los diez skills `sa-*`, y no nombra `sa-new-change`, `sa-continue-change`, `sa-ff-change`, `sa-bulk-archive-change` ni `sa-onboard`

#### Scenario: Skills que mencionaban un workflow retirado
- **WHEN** se instalan `sa-update-change` y `sa-sync-specs`
- **THEN** sus instrucciones no hablan de un workflow para continuar un change ni de archivar varios juntos

#### Scenario: Sugerencia de inicio sin propose
- **GIVEN** un perfil `custom` con `specify`, `plan`, `tasks` y `apply`, sin `propose`
- **WHEN** termina `specagile init --tools claude`
- **THEN** la salida sugiere empezar el primer change con `/sa-specify`

### Requirement: La CLI y los changes existentes no cambian
Retirar los cinco skills SHALL NOT quitar ni cambiar comandos de la CLI. Un change creado con un skill retirado SHALL poder continuarse, implementarse y archivarse con los skills que quedan.

#### Scenario: Crear un change vacío
- **WHEN** el usuario ejecuta `specagile new change add-login`
- **THEN** se crea `changes/add-login/` con sus metadatos y sin artefactos, como antes

#### Scenario: Continuar un change a medio planificar
- **GIVEN** un change `add-login` creado con `sa-new-change`, que solo tiene `proposal.md`
- **WHEN** el usuario pide a `sa-specify` continuar `add-login`
- **THEN** el skill escribe los specs que faltan en ese mismo change

#### Scenario: Obtener el siguiente artefacto por la CLI
- **GIVEN** un change con un esquema propio, sin etapas `specs` ni `tasks`
- **WHEN** el usuario ejecuta `specagile status --change <nombre>` y `specagile instructions <artefacto> --change <nombre>`
- **THEN** la CLI indica el siguiente artefacto y cómo escribirlo, como antes

### Requirement: Una sincronización con upstream no reincorpora los workflows retirados
Upstream conserva los cinco workflows. Después de integrar un cambio de upstream sobre ellos, SpecAgile SHALL seguir sin ofrecerlos. Si la integración vuelve a sumar alguno a los workflows, a los skills generados, a la carpeta `skills/` o a la tabla del router, la compilación o la suite de tests SHALL fallar y nombrarlo.

#### Scenario: Upstream modifica uno de los workflows
- **WHEN** upstream modificó las instrucciones de su workflow `onboard` y el mantenedor sincroniza
- **THEN** el cambio se integra sin conflicto, y SpecAgile no genera ni distribuye `sa-onboard`

#### Scenario: Un merge vuelve a sumar un workflow
- **WHEN** al resolver un conflicto el mantenedor deja `bulk-archive` en la lista de workflows
- **THEN** la compilación o la suite de tests falla y nombra `bulk-archive`

#### Scenario: Upstream reescribe la tabla del router
- **WHEN** upstream cambia el texto de la fila del router que lleva a uno de los workflows retirados
- **THEN** la generación de skills falla y muestra el texto que ya no encuentra
