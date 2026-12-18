## ADDED Requirements

### Requirement: Presets, acciones y checkouts dedicados usan el layout de SpecAgile
Los presets (`presets:`), las acciones de ciclo de vida (`lifecycle:`) y la declaración de un checkout dedicado (`store: { id, checkout: dedicated }`) SHALL leerse y escribirse en `specagile/config.yaml` del proyecto o del store. El preset de un change SHALL guardarse como `preset:` en `.specagile.yaml`, y SHALL leerse también de un `.openspec.yaml` que el change todavía tenga. El binding de un checkout dedicado SHALL guardarse en `specagile/.local/`. Las colecciones de presets descargadas SHALL guardarse en la carpeta de datos `specagile`. Los mensajes de esos comandos SHALL nombrar `specagile` y `specagile/config.yaml`.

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
- **THEN** el comando usa el store, sin pedir la migración
