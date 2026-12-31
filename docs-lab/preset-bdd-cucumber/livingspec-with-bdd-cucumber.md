# Implementar Living Spec con BDD y Cucumber


## Introducción

Se busca extender SpecAgile para habilitar la implementación de Living Spec utilizando BDD con Cucumber.

## Preset

Una estrategia de extender SpecAgile es mediante el uso de preset agregando un preset bdd-cucumber.
El preset bdd-cucumber guía a SpecAgile para convertir cada propuesta de cambio del spec.md en documentación viva y pruebas para las capacidades con interfaz de usuario usando features de Cucumber. El preset indica cómo verificar cada escenario mediante Cucumber, pruebas unitarias, pruebas del paquete compilado o revisión manual.

## Diagrama de correspondencia entre spec.md y .feature

```mermaid
flowchart TD
    subgraph ChangeInOpenSpecFormat ["OpenSpec/SpecAgile - Spec (Archivo spec.md)"]
        SPEC["Spec (spec.md)<br/>(Dominio / Purpose / Deltas: ADDED, MODIFIED, REMOVED)"]
        REQ["Requirement (### Requirement:)<br/>(Regla observable con SHALL / MUST)"]
        OSCEN["Scenario (#### Scenario:)<br/>(Ejemplo en Markdown: GIVEN / WHEN / THEN)"]
        SPEC -->|"define (1 a N)"| REQ
        REQ -->|"ejemplificado por (1 a N)"| OSCEN
    end

    subgraph DocumentacionSpecViva ["Specs - Documentación Viva - Archivo .feature (Permanente)"]
        FEAT["Feature<br/>(Capacidad del sistema)"]
        RULE["Rule (Opcional)<br/>(Regla de negocio específica)"]
        SCEN["Scenario / Example<br/>(Gherkin Ejemplo concreto en estilo declarativo)"]
        STEPS["Pasos Gherkin<br/>(Given / When / Then) en escenario E2E"]
        FEAT -->|"agrupa (0 a N)"| RULE
        RULE -->|"ilustrada por (1 a N)"| SCEN
        FEAT -.->|"contiene directo si no hay Rule"| SCEN
        SCEN -->|"compuesto por (1 a N)"| STEPS
    end

    subgraph VerificacionAutomatizadaDelSpec ["Código - Ejecución en Cucumber"]
        SDTEST["Step Definitions<br/>(Test Code)"]
        SYS["Sistema bajo prueba (Source Code)"]
        SDTEST -->|"verifica"| SYS
    end

    SPEC -.->|"se proyecta a"| FEAT
    REQ -->|"se mapea a (1 a 1)"| RULE
    OSCEN -->|"se traduce a (1 a 1)"| SCEN
    STEPS -->|"se mapean a (N a 1)"| SDTEST
```

## Reglas de correspondencia:

- Spec → Feature:  para capacidades con UI. El delta es temporal y el .feature queda como especificación permanente. Las capacidades sin UI conservan un spec.md.
- Requirement → Rule: es 1 a 1. Cada requisito nuevo o modificado requiere una Rule: con el mismo nombre y texto normativo con MUST. Solo admite escenarios directos bajo Feature como excepción para archivos anteriores. Rule es obligatoria para los requisitos nuevos o modificados.
- Scenario Markdown → Scenario Gherkin: mantener la correspondencia 1:1 entre cada escenario del spec.md y su escenario en el .feature. Si dos escenarios comprueban exactamente lo mismo, conviene consolidarlos en la propuesta antes de implementar. El .feature queda como única especificación viva al archivar el cambio. La relación 1:1 permite comprobar qué pasó con cada ejemplo y detectar si se perdió una condición, un resultado esperado o un caso límite. Se prohíbe agrupar varios escenarios del delta en un único Scenario Outline.
- Steps → Step Definitions → Sistema: solo los escenarios E2E pasan por Cucumber y para E2E se exige reutilizar definiciones y comprobar que cada paso tenga una coincidencia inequívoca. Los escenarios @unit, @build y @manual siguen otras vías de verificación no e2e. 

## Otras reglas

- Antes de implementar, prepara los escenarios y sus pasos. Comprueba que Cucumber descubre los E2E sin pasos ambiguos ni indefinidos y demuestra el fallo esperado (RED) para el comportamiento nuevo.
- Al terminar la implementación, verifica la correspondencia 1:1 en ambos sentidos y ejecuta cada escenario en su nivel. Registra los resultados y la evidencia de éxito (GREEN).
- Antes de archivar, comprueba que cada regla modificada o añadida contiene exactamente los escenarios del delta. Si faltan, sobran, se duplican o se agrupan escenarios, se etiene el archivo. 
- Para las capacidades con interfaz de usuario, elige Archive without syncing.
- Si el cambio también incluye capacidades sin interfaz de usuario, sincroniza primero solo sus archivos spec.md con sa-sync-specs y después archiva el cambio sin sincronizar. 

## Convención de etiquetas

| Etiqueta de nivel     | Quién verifica el escenario                                                               |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Sin etiqueta de nivel | Cucumber ejecuta el escenario E2E en el navegador.                                        |
| `@unit`               | Una prueba unitaria o de componente con el mismo título que el escenario.                 |
| `@build`              | Una prueba del paquete compilado con el mismo título que el escenario.                    |
| `@manual`             | Una persona registra el resultado. El escenario queda pendiente hasta que haya evidencia. |


## Artefactos de extensión necesarios

La estrategia es combinar un preset, un guardrail y un script determinista para asegurar que cada cambio en el spec.md se refleje correctamente en la documentación viva y que los escenarios E2E se verifiquen adecuadamente antes de archivar.

- **Preset:** guía a SpecAgile para convertir cada propuesta de cambio del spec.md en documentación viva.
- **Guardrail:** define las reglas LSPEC-xx para organizar los .feature, etiquetar escenarios y verificar su cobertura. El agente lo consulta antes de implementar y el script check-living-spec.mjs lo verifica antes de archivar.
- **Script:** un script (`check-living-spec.mjs`) para verificar que los cambios en los `.feature` cumplan con las reglas del guardrail antes de archivar.

El usuario debe asegurarse de que estos artefactos estén presentes y correctamente configurados en el proyecto para que la documentación viva y la verificación de escenarios E2E funcionen según lo esperado.

Además debe asegurarse de tener configurados Cucumber y las suites de prueba correspondientes en el proyecto para que los escenarios E2E se ejecuten correctamente y asì las specs vivas sean ejecutables.
