<p align="center">
  <a href="https://github.com/dariopalminio/specagile">
    <picture>
      <source srcset="assets/specagile_bg.png">
      <img src="assets/specagile_bg.png" alt="Logo de SpecAgile">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/dariopalminio/specagile/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/dariopalminio/specagile/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="https://www.npmjs.com/package/specagile"><img alt="versión en npm" src="https://img.shields.io/npm/v/specagile?style=flat-square" /></a>
  <a href="./LICENSE"><img alt="Licencia: MIT" src="https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>Español</strong>
</p>

<details>
<summary><strong>Estadísticas del proyecto</strong></summary>

[![Estrellas](https://img.shields.io/github/stars/dariopalminio/specagile?style=flat-square&label=Stars)](https://github.com/dariopalminio/specagile/stargazers)
[![Descargas](https://img.shields.io/npm/dm/specagile?style=flat-square&label=Downloads/mo)](https://www.npmjs.com/package/specagile)
[![Colaboradores](https://img.shields.io/github/contributors/dariopalminio/specagile?style=flat-square&label=Contributors)](https://github.com/dariopalminio/specagile/graphs/contributors)

</details>
<p></p>

# SpecAgile

Nuestra filosofía:

```text
→ Fluido, no rígido
→ Flexible: desarrollo iterativo o por fases
→ Fácil, no complejo
→ Pensado para proyectos existentes o nuevos
→ Escalable, de proyectos personales a empresas
→ Independiente de la herramienta
→ Mantiene activa la spec viva
```

<!-- TODO: Agregar un GIF de demostración del flujo /sa-propose → /sa-archive -->

> [!NOTE]
> **SpecAgile** es un fork de [OpenSpec](https://github.com/Fission-AI/OpenSpec). Su CLI es `specagile` y sus skills se llaman `sa-*` (`/sa-propose`, `/sa-implement`, …). Usa una sola de las dos herramientas en cada proyecto, OpenSpec o SpecAgile, no ambas: cada una actualiza sus propios skills. Los comandos y las guías están en la [documentación de SpecAgile](#documentación).

## Míralo en acción

### Ejemplo de un flujo corto

```text
Tú:  /sa-propose add-dark-mode
IA:  Creé changes/add-dark-mode/
     ✓ proposal.md — por qué lo hacemos y qué cambia
     ✓ specs/       — requisitos y escenarios
     ✓ design.md    — enfoque técnico
     ✓ tasks.md     — lista de tareas de implementación
     ¡Listo para implementar!

Tú:  /sa-implement
IA:  Implementando las tareas...
     ✓ 1.1 Agregar el proveedor de contexto del tema
     ✓ 1.2 Crear el componente del selector
     ✓ 2.1 Agregar las variables CSS
     ✓ 2.2 Conectar localStorage
     ¡Todas las tareas completas!

Tú:  /sa-archive
IA:  Archivado en changes/archive/2025-01-23-add-dark-mode/
     Specs actualizadas. Listo para la próxima funcionalidad.
```

### Ejemplo de un flujo largo

```text
Tú:  /sa-explore
IA:  ¿Qué te gustaría explorar?
Tú:  Quiero un modo oscuro, pero no sé cómo hacerlo de forma limpia.
IA:  Déjame ver cómo manejas los estilos...
     El camino más limpio: variables CSS y un contexto de tema pequeño,
     que detecte la preferencia del sistema. Sin dependencias nuevas. ¿Definimos el alcance?
Tú:  Sí, hagámoslo.

Tú:  /sa-specify add-dark-mode
IA:  Creé changes/add-dark-mode/
     ✓ proposal.md — por qué lo hacemos y qué cambia
     ✓ specs/       — requisitos y escenarios
     ¡Listo para el plan!

Tú:  /sa-plan add-dark-mode
IA:
     ✓ design.md    — enfoque técnico
     ¡Listo para las tareas!

Tú:  /sa-tasks add-dark-mode
IA:
     ✓ tasks.md     — lista de tareas de implementación
     ¡Listo para implementar!

Tú:  /sa-implement
IA:  Implementando las tareas...
     ✓ 1.1 Agregar el proveedor de contexto del tema
     ✓ 1.2 Crear el componente del selector
     ✓ 2.1 Agregar las variables CSS
     ✓ 2.2 Conectar localStorage
     ¡Todas las tareas completas!

Tú:  /sa-audit add-dark-mode
IA:  Auditando el change antes de su pull request...
     ✓ Completitud — 4/4 tareas, 1 requisito
     ✓ Corrección  — 1/1 requisito cubierto
     ✓ Coherencia  — sigue design.md
     Todos los chequeos pasaron. Listo para el PR.

Tú:  /sa-archive
IA:  Archivado en changes/archive/2025-01-23-add-dark-mode/
     Specs actualizadas. Listo para la próxima funcionalidad.
```

<details>
<summary><strong>¿Cómo se ven las specs?</strong></summary>

Son Markdown común: requisitos con escenarios concretos, sin una sintaxis especial que aprender. Los encabezados y las palabras clave (`Requirement`, `Scenario`, `SHALL`, `WHEN`, `THEN`) van en inglés; el resto puede ir en tu idioma. Esto es lo que va en la carpeta `specs/` que se creó arriba:

```markdown
## ADDED Requirements

### Requirement: Selección de tema
La aplicación SHALL permitir que los usuarios cambien entre los temas claro y oscuro,
con la preferencia del sistema como valor por defecto.

#### Scenario: El usuario activa el modo oscuro
- **WHEN** el usuario hace clic en el selector de tema
- **THEN** la aplicación cambia al modo oscuro y guarda la elección
```

Las escribe tu IA; tú revisas el plan antes de que se escriba código.

</details>

## Por qué los equipos adoptan SpecAgile

Si trabajas solo, SpecAgile los mantiene alineados a ti y a tu IA en un único repositorio. En un equipo, lo difícil es otra cosa: una funcionalidad abarca el servidor de la API, la aplicación web y una biblioteca compartida; los requisitos son de un equipo y los usan otros; la planificación empieza antes de que exista código.

**Planifica donde se junta el trabajo.** En un monorepo, la planificación está en la raíz y la usan todos los paquetes. Si tienes varios repositorios, ponlos en un *metarepo*: un repositorio contiene `specs/` y `changes/`, tus repos de código se clonan dentro y cada comando que ejecutas en ellos encuentra esa planificación. Se comparte con `git push`, como todo lo demás.

- **Funcionalidades entre repos**: un change y un plan, aunque el código termine en tres repos.
- **Requisitos compartidos**: un solo conjunto de specs que todo tu equipo y cada agente de código pueden leer, justo donde trabajan. Sin una wiki que se desactualiza.
- **El plan antes que el código**: registra el plan ahora; los repos de código se ponen al día después.

> [Planificar para varios paquetes o repositorios](docs-lab/start/setup.md#plan-for-several-packages-or-repositories) muestra cómo configurarlo. ¿Vienes de los stores, que SpecAgile tuvo hasta la 7.2? Consulta [Dejar los stores](docs-lab/help/move-off-stores.md).

## Inicio rápido

Instala SpecAgile desde npm (necesita Node.js 22.20.0 o superior):

```bash
npm install -g specagile
```

Con otro gestor de paquetes: `pnpm add -g specagile`, `yarn global add specagile` o `bun add -g specagile`.

Eso deja `specagile` en tu `PATH`. SpecAgile es un paquete npm propio, así que nunca instala un ejecutable `openspec`: si tienes OpenSpec instalado al lado, sigue funcionando como `openspec`. (Los instaladores de curl, PowerShell y Homebrew de openspec.dev, y `npm install -g @fission-ai/openspec`, instalan OpenSpec, no SpecAgile).

Para trabajar en el propio SpecAgile, instálalo desde un clon de [su repositorio](https://github.com/dariopalminio/specagile) (necesita pnpm):

```bash
pnpm install
pnpm build
pnpm link --global
```

> [!NOTE]
> Si instalaste globalmente una versión anterior de este fork desde su tarball, se llamaba `@fission-ai/openspec` y reemplazó a cualquier OpenSpec que hubiera en la misma carpeta de npm. Quítala con `npm uninstall -g @fission-ai/openspec`, instala `specagile` y vuelve a instalar OpenSpec si también lo usas.

Después, ve a la carpeta de tu proyecto e inicialízalo:

```bash
cd your-project
specagile init
```

Ahora habla con tu IA:

- **¿Todavía no sabes qué construir?** Empieza con `/sa-explore`, un compañero para pensar sin compromiso que lee tu código, evalúa opciones y da forma a un plan antes de que se escriba código. ([Guía de inicio rápido](docs-lab/start/quickstart.md))
- **¿Ya sabes lo que quieres?** Ve directo a `/sa-propose <lo-que-quieres-construir>`.
- **¿Quieres acordar el *qué* antes que el *cómo*?** Usa el flujo largo, `sa-specify` → `sa-plan` → `sa-tasks` → `sa-implement`: `/sa-specify <lo-que-quieres-construir>` escribe la propuesta y las specs y se detiene ahí, para que tu equipo pueda revisarlas; luego `/sa-plan` escribe el diseño técnico, `/sa-tasks` lo divide en tareas y `/sa-implement` las implementa. `/sa-propose` sigue siendo el atajo de un solo paso, que escribe todos los artefactos de planificación a la vez.
- **¿Listo para el pull request?** Ejecuta `/sa-audit` para contrastar el change con su Definition of Done y detectar derivas entre la spec y el código. Informa sin cambiar nada, y ejecutarlo queda a tu criterio.
- **¿No sabes qué skill necesitas?** Pregúntale a `/specagile`, el router: revisa en qué punto está tu proyecto y luego responde o pasa el pedido al skill correcto. Viene con todos los perfiles.
- **¿La misma configuración en muchos repos?** Comparte un esquema, el contexto, las reglas y las [acciones de ciclo de vida](docs-lab/customize/lifecycle-actions.md) como un [preset](docs-lab/customize/presets.md): `specagile preset add <preset> <repo-o-ruta>` lo vincula en `specagile/config.yaml`, y los changes nuevos lo usan. SpecAgile trae uno propio, [`bdd-cucumber`](presets/README.md), para equipos que quieren que sus archivos `.feature` de Cucumber sean la única especificación permanente.

Todos estos están en el perfil por defecto. Para dejar afuera los que no uses, elige tus workflows con `specagile config profile` y aplica el cambio con `specagile update` (consulta [Perfiles](docs-lab/customize/profiles.md)).

Son skills. La mayoría de las herramientas los invocan como `/sa-propose`, y Codex como `$sa-propose`; también puedes pedir el trabajo con tus palabras. `specagile init` muestra la forma correcta para las herramientas que elegiste: consulta [Herramientas compatibles](docs-lab/reference/supported-tools.md). ¿Vienes de la 1.x y sus comandos `/opsx:*`? Consulta [Actualizar a la 2.0](docs-lab/help/upgrade-to-2.md).

**¿Vienes de OpenSpec?** En un proyecto configurado con `openspec init`, ejecuta `specagile update`. Instala los skills `sa-*` y quita los skills `openspec-*` que escribió OpenSpec, siempre que no tengan cambios; un skill que editaste se queda donde está y aparece en la salida. También mueve la carpeta `openspec/` del proyecto al layout de SpecAgile, con `specs/`, `changes/` y `specagile/` en la raíz, y renombra el `.openspec.yaml` de cada change activo a `.specagile.yaml`; haz un commit con ese cambio (consulta [Pasar al layout de SpecAgile](docs-lab/help/move-to-the-specagile-layout.md)). A partir de ahí, usa `specagile` en ese proyecto: OpenSpec ya no encuentra ahí su planificación.

## Documentación

Empieza por las guías de SpecAgile en este repositorio (en inglés):

→ **[Instalación](docs-lab/start/installation.md)**: instalar y actualizar la CLI<br>
→ **[Guía de inicio rápido](docs-lab/start/quickstart.md)**: tu primer change, de principio a fin<br>
→ **[Configurar tu proyecto](docs-lab/start/setup.md)**: qué instala `specagile init`<br>
→ **[CLI](docs-lab/reference/cli.md)**: referencia de la terminal<br>
→ **[Herramientas compatibles](docs-lab/reference/supported-tools.md)**: integraciones y rutas de instalación<br>
→ **[Personalizar](docs-lab/customize/overview.md)**: perfiles, configuración del proyecto y esquemas<br>
→ **[Worksets](docs-lab/multi-repo/worksets.md)**: abrir varios repos juntos, para que tu agente los vea todos (beta)

## ¿Por qué SpecAgile?

Los asistentes de código con IA son potentes, pero impredecibles cuando los requisitos solo existen en el historial del chat. SpecAgile agrega una capa ligera de specs para que acuerden qué construir antes de que se escriba código.

- **Acuerden antes de construir**: las personas y la IA se alinean en las specs antes de que se escriba código
- **Mantén el orden**: cada change tiene su propia carpeta con la propuesta, las specs, el diseño y las tareas
- **Trabaja con fluidez**: actualiza cualquier artefacto en cualquier momento, sin fases rígidas
- **Usa tus herramientas**: funciona con más de 30 asistentes de IA mediante skills

## Actualizar SpecAgile

**Actualizar la CLI**

```bash
npm install -g specagile@latest
```

`specagile update` te avisa cuando hay una versión más nueva y, si lo instalaste con npm, te ofrece ejecutar ese comando. Desde un clon, ejecuta en su lugar `git pull`, `pnpm install` y `pnpm build`; el enlace global toma la compilación nueva.

**Actualizar las instrucciones de los agentes**

Ejecuta esto una vez para actualizar los skills instalados en tu máquina. Si tu equipo guarda los skills en Git, ejecútalo en cada proyecto que los tenga en su repositorio.

```bash
specagile update
```

## Notas de uso

**Elección del modelo**: SpecAgile funciona mejor con modelos que pueden razonar sobre tu código, tanto para planificar como para implementar.

**Higiene del contexto**: SpecAgile se beneficia de una ventana de contexto limpia. Limpia el contexto antes de empezar a implementar y mantenlo ordenado durante toda la sesión.

## Contribuir

Reporta errores y propón mejoras en los [issues de SpecAgile](https://github.com/dariopalminio/specagile/issues).

## Otros

<details>
<summary><strong>Telemetría</strong></summary>

SpecAgile no envía telemetría: no registra el uso ni muestra un aviso en la primera ejecución, sin importar lo que diga `telemetry.enabled` en la configuración. (OpenSpec recopila estadísticas de uso anónimas; SpecAgile lo desactivó).

</details>

## Licencia

MIT
