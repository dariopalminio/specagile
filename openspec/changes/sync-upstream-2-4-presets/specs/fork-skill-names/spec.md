## ADDED Requirements

### Requirement: El router se instala como `specagile`
El skill router de upstream (workflow `router`, skill `openspec`) SHALL instalarse como `specagile`, con `name: specagile` y sus archivos `references/` con la identidad del fork. SHALL instalarse con cualquier perfil que tenga al menos un workflow, en el proyecto o en las carpetas globales según el alcance. Su tabla de skills SHALL incluir `sa-specify`, `sa-plan` y `sa-tasks`, y SHALL presentar `sa-audit` como la auditoría antes del pull request. El router SHALL NOT tener nombre anterior: un skill `openspec` en un proyecto o en las carpetas globales pertenece a una instalación de OpenSpec y SHALL NOT migrarse, borrarse ni traducirse.

#### Scenario: Instalar el perfil core
- **WHEN** el usuario corre `specagile init --tools claude --scope project` con el perfil `core`
- **THEN** `.agents/skills/` tiene `specagile/SKILL.md` y sus `references/`, además de los diez skills `sa-*` del perfil
- **AND** `specagile/SKILL.md` nombra `/sa-specify`, `/sa-plan` y `/sa-tasks` y ninguna ruta bajo `openspec/`

#### Scenario: Un router de OpenSpec en el proyecto
- **WHEN** `.agents/skills/openspec/SKILL.md` existe en un proyecto y el usuario corre `specagile update`
- **THEN** ese archivo queda como estaba
