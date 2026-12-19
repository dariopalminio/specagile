# Spec Delta

## MODIFIED Requirements

### Requirement: Lista explícita de rutas eliminadas por el fork
El fork SHALL declarar en una única lista explícita las rutas que eliminó de upstream: las del sitio de documentación (la carpeta `website/` y el archivo `test/website-preview.test.ts`) y las de los stores (su código, sus tests y sus páginas de `docs-lab/`). La sincronización SHALL tratar como eliminada solo una ruta que coincida exactamente con una entrada de esa lista o que esté dentro de una carpeta listada; ninguna otra ruta se ve afectada.

#### Scenario: Una carpeta listada cubre todo su contenido
- **WHEN** upstream modifica `website/app/layout.tsx`
- **THEN** la sincronización trata ese archivo como eliminado por el fork, porque está dentro de la carpeta listada `website/`

#### Scenario: Rutas con nombre parecido no se ven afectadas
- **WHEN** upstream agrega `website-assets/logo.svg` o `test/website-preview.helpers.ts`
- **THEN** esos archivos se incorporan al fork como cualquier otro cambio de upstream, porque no coinciden con ninguna entrada de la lista

#### Scenario: Otras carpetas de documentación se conservan
- **WHEN** upstream modifica archivos en `docs/` o `docs-lab/` que no están en la lista
- **THEN** esos cambios se incorporan al fork con normalidad

#### Scenario: Upstream modifica el código de los stores
- **WHEN** upstream modificó `src/core/store/registry.ts`, agregó `src/core/store/sync.ts` y modificó `src/commands/store.ts`, y el mantenedor sincroniza
- **THEN** esos archivos siguen ausentes en el fork y no queda conflicto pendiente sobre ellos

#### Scenario: Upstream modifica un archivo compartido que usaba stores
- **WHEN** upstream modifica `src/core/root-selection.ts` en las mismas líneas que el fork cambió
- **THEN** la sincronización deja ese conflicto para el mantenedor, como cualquier conflicto real
