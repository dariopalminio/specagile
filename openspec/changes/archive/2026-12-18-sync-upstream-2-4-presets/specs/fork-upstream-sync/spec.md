## ADDED Requirements

### Requirement: Sincronizar desde un tag de release de upstream
El script de sincronización SHALL aceptar `--tag <nombre>` para mergear un tag de release de upstream en lugar de una rama. SHALL traer solo ese tag, sin los demás tags del remoto, a `refs/remotes/<remote>/tags/<nombre>`, de modo que nunca reemplace un tag del fork con el mismo nombre. SHALL aplicar a ese merge las mismas reglas que a una rama: rutas eliminadas fuera, conflictos reales para el mantenedor y `--no-commit` para revisar. `--tag` y `--branch` SHALL ser excluyentes.

#### Scenario: Mergear un release de upstream
- **WHEN** el mantenedor corre `node scripts/fork/sync-upstream.mjs --tag v2.4.1`
- **THEN** el merge tiene como segundo padre el commit del tag `v2.4.1` de upstream, no la punta de `upstream/main`
- **AND** las rutas eliminadas por el fork quedan fuera del merge

#### Scenario: El fork tiene un tag con el mismo nombre
- **WHEN** el fork tiene su propio tag `v2.1.1` y el mantenedor mergea el tag `v2.1.1` de upstream
- **THEN** el tag `v2.1.1` del fork sigue apuntando a su commit
- **AND** no se crea ningún otro tag de upstream en el clon

#### Scenario: El tag no existe en upstream
- **WHEN** el mantenedor pide un tag que upstream no tiene
- **THEN** el script termina con código 1, nombra el tag y no deja ningún merge en curso

#### Scenario: Rama y tag a la vez
- **WHEN** el mantenedor pasa `--branch` y `--tag`
- **THEN** el script termina con código 1 y dice que no se pueden usar juntos
