# Implementar Living Spec con BDD y Cucumber


## Introducción

Se busca extender SpecAgile para habilitar la implementación de Living Spec utilizando BDD con Cucumber.
Al archivar un cambio, SpecAgile deja la especificación en `spec.md`, un texto que ninguna prueba ejecuta y que puede alejarse del comportamiento real sin que nadie lo note. Un equipo que trabaja con BDD ya escribe esos mismos escenarios en archivos `.feature`, así que mantiene dos especificaciones de lo mismo.
El preset busca dejar una sola: los `.feature` pasan a ser la especificación permanente, y un cambio se archiva cuando hay evidencia de que cada escenario se verificó.

## Preset

Una estrategia de extender SpecAgile es mediante el uso de preset agregando un preset bdd-cucumber.
El preset bdd-cucumber guía a SpecAgile para convertir cada propuesta de cambio del spec.md en documentación viva y pruebas para todas las capacidades usando archivos `.feature`. El preset indica cómo verificar cada escenario mediante Cucumber, pruebas de integración de API, pruebas unitarias, pruebas del paquete compilado o revisión manual.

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
        STEPS["Pasos Gherkin<br/>(Given / When / Then) en cada escenario"]
        FEAT -->|"agrupa (0 a N)"| RULE
        RULE -->|"ilustrada por (1 a N)"| SCEN
        FEAT -.->|"contiene directo si no hay Rule"| SCEN
        SCEN -->|"compuesto por (1 a N)"| STEPS
    end

    subgraph VerificacionAutomatizadaDelSpec ["Código - Pruebas de navegador y API"]
        API["Prueba de integración de API"]
        SDTEST["Step Definitions<br/>(Test Code)"]
        SYS["Sistema bajo prueba (Source Code)"]
        SDTEST -->|"verifica"| SYS
    end

    SPEC -.->|"se proyecta a"| FEAT
    REQ -->|"se mapea a (1 a 1)"| RULE
    OSCEN -->|"se traduce a (1 a 1)"| SCEN
    STEPS -->|"solo E2E"| SDTEST
    SCEN -.->|"@api: título exacto"| API
    API -->|"petición directa"| SYS
```

## Reglas de correspondencia:

- Spec → Feature: cada capacidad mantiene todos sus requisitos en un `.feature`, incluso si solo expone una API. El `spec.md` del cambio es temporal.
- Requirement → Rule: es 1 a 1. Cada requisito nuevo o modificado requiere una Rule: con el mismo nombre y texto normativo con MUST. Solo admite escenarios directos bajo Feature como excepción para archivos anteriores. Rule es obligatoria para los requisitos nuevos o modificados.
- Scenario Markdown → Scenario Gherkin: mantener la correspondencia 1:1 entre cada escenario del spec.md y su escenario en el .feature. Si dos escenarios comprueban exactamente lo mismo, conviene consolidarlos en la propuesta antes de implementar. El .feature queda como única especificación viva al archivar el cambio. La relación 1:1 permite comprobar qué pasó con cada ejemplo y detectar si se perdió una condición, un resultado esperado o un caso límite. Se prohíbe agrupar varios escenarios del delta en un único Scenario Outline.
- Los escenarios E2E usan pasos de Cucumber con una definición inequívoca por paso. Cada `@api` se corresponde con una prueba que llama directamente a la API y comprueba la respuesta y los efectos observables.

## Otras reglas

- Antes de implementar, prepara los escenarios y sus pasos. Comprueba que Cucumber descubre los E2E sin pasos ambiguos ni indefinidos y demuestra el fallo esperado (RED) para el comportamiento nuevo.
- Al terminar la implementación, verifica la correspondencia 1:1 en ambos sentidos y ejecuta cada escenario en su nivel. Registra los resultados y la evidencia de éxito (GREEN).
- Antes de archivar, comprueba que cada regla modificada o añadida contiene exactamente los escenarios del delta. Detén el proceso si faltan, sobran, se duplican o se agrupan escenarios.
- Si hay un `spec.md` vigente, transfiere también los requisitos que el cambio conserva y revisa la equivalencia antes de retirar el original.
- Genera el informe con `node tools/archive-bdd.mjs <change> --prepare`. Revisa la equivalencia y registra los resultados en `changes/<change>/bdd-evidence.json`. Archiva con `node tools/archive-bdd.mjs <change>` desde la raíz.

## Convención de etiquetas

| Etiqueta de nivel     | Quién verifica el escenario                                                               |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Sin etiqueta de nivel | Cucumber ejecuta el escenario E2E en el navegador.                                        |
| `@api`                | Una prueba de integración con el mismo título llama directamente a la API.               |
| `@unit`               | Una prueba unitaria o de componente con el mismo título que el escenario.                 |
| `@build`              | Una prueba del paquete compilado con el mismo título que el escenario.                    |
| `@manual`             | Una persona registra el resultado. El escenario queda pendiente hasta que haya evidencia. |


## Artefactos de extensión necesarios

El preset combina una revisión semántica con comprobaciones automáticas antes de archivar.

- **Preset:** guía a SpecAgile para convertir cada propuesta de cambio del spec.md en documentación viva.
- **Guardrail:** define las reglas LSPEC-xx para organizar los .feature, etiquetar escenarios y verificar su cobertura. El agente lo consulta antes de implementar y el script check-living-spec.mjs lo verifica antes de archivar.
- **Scripts:** `check-living-spec.mjs` revisa la estructura de los `.feature`. `archive-bdd.mjs` ejecuta esa comprobación, contrasta los deltas con las reglas y escenarios y verifica la vigencia del informe antes de archivar. La CLI directa permite omitir este flujo.

El usuario debe asegurarse de que estos artefactos estén presentes y correctamente configurados en el proyecto para que la documentación viva y la verificación de escenarios de cada nivel funcionen según lo esperado.

Configura Cucumber solo cuando haya escenarios de navegador. Para los escenarios `@api`, ejecuta las pruebas de integración y registra sus resultados. Consulta el [README del preset](../../presets/README.md) para las rutas, las etiquetas y los comandos.
