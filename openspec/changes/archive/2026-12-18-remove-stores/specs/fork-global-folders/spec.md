# Spec Delta

## MODIFIED Requirements

### Requirement: Los datos globales viven en una carpeta `specagile`
SpecAgile SHALL guardar sus datos globales (los worksets, los esquemas globales en `schemas/`, las colecciones de presets descargadas y la lista de proyectos conocidos) en una carpeta `specagile`. La carpeta SHALL estar en `$XDG_DATA_HOME/specagile/` cuando esa variable está definida, en cualquier plataforma. Sin esa variable, SHALL estar en `%LOCALAPPDATA%\specagile\` en Windows y en `~/.local/share/specagile/` en macOS y Linux.

#### Scenario: Guardar un workset en Windows
- **GIVEN** en Windows, `%LOCALAPPDATA%` es `C:\Users\Ana\AppData\Local` y `XDG_DATA_HOME` no está definida
- **WHEN** el usuario ejecuta `specagile workset create platform --member D:\repos\shop --tool code`
- **THEN** el workset queda guardado bajo `C:\Users\Ana\AppData\Local\specagile\`
- **AND** `specagile workset list` lista `platform`

#### Scenario: Registrar un store en Windows
- **GIVEN** en Windows, `%LOCALAPPDATA%` es `C:\Users\Ana\AppData\Local` y `XDG_DATA_HOME` no está definida
- **WHEN** el usuario ejecuta `specagile store setup team --path D:\stores\team`
- **THEN** el comando falla explicando que SpecAgile no tiene stores
- **AND** no se crea nada en `C:\Users\Ana\AppData\Local\specagile\` ni en `D:\stores\team`

#### Scenario: Esquema global en macOS y Linux
- **GIVEN** en macOS o Linux, `XDG_DATA_HOME` no está definida, y existe `schema.yaml` en `.local/share/specagile/schemas/my-flow/`, dentro de la carpeta personal
- **WHEN** el usuario ejecuta `specagile schemas`
- **THEN** la salida lista `my-flow` como esquema del usuario

#### Scenario: XDG_DATA_HOME definida
- **GIVEN** `XDG_DATA_HOME` es `/srv/data` y existe `/srv/data/specagile/schemas/my-flow/schema.yaml`
- **WHEN** el usuario ejecuta `specagile schemas`
- **THEN** la salida lista `my-flow` como esquema del usuario

### Requirement: SpecAgile no usa las carpetas globales de OpenSpec
SpecAgile SHALL ignorar las carpetas globales `openspec` de configuración y de datos: no las lee, no las copia, no las crea y no las modifica. Lo que guarda `openspec` SHALL no cambiar lo que instala o lista `specagile`, y lo que guarda `specagile` SHALL no cambiar lo que usa `openspec`.

#### Scenario: Un perfil custom de OpenSpec no limita los skills de SpecAgile
- **GIVEN** la config global de OpenSpec tiene `"profile": "custom"` con los workflows `propose`, `explore`, `apply` y `archive`
- **AND** SpecAgile todavía no tiene config global
- **WHEN** el usuario ejecuta `specagile init --tools claude` en un proyecto nuevo
- **THEN** quedan instalados `sa-propose`, `sa-explore`, `sa-specify`, `sa-plan`, `sa-tasks`, `sa-implement`, `sa-audit`, `sa-update-change`, `sa-sync-specs` y `sa-archive`
- **AND** la config global de OpenSpec queda sin cambios

#### Scenario: Un ajuste de SpecAgile no cambia OpenSpec
- **GIVEN** existe la config global de OpenSpec
- **WHEN** el usuario ejecuta `specagile config profile custom` y elige los workflows `propose` y `explore`
- **THEN** la config global de SpecAgile tiene `"profile": "custom"` con esos workflows
- **AND** la config global de OpenSpec queda sin cambios

#### Scenario: Los stores de OpenSpec no aparecen en SpecAgile
- **GIVEN** el store `team` está registrado con `openspec store register` y la config global de OpenSpec tiene `defaultStore: team`
- **WHEN** el usuario ejecuta `specagile list` en una carpeta sin proyecto
- **THEN** la salida indica que no hay proyecto y no menciona `team`
- **AND** el registro y la config global de OpenSpec quedan sin cambios

#### Scenario: Primera ejecución sin carpetas de SpecAgile
- **GIVEN** existen las carpetas globales de OpenSpec y no existen las de SpecAgile
- **WHEN** el usuario ejecuta `specagile config list`
- **THEN** la salida muestra los valores por defecto de SpecAgile, con el perfil `core`
- **AND** no se crea ninguna carpeta global de SpecAgile
