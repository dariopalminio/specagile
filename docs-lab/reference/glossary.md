# Glossary

> Every OpenSpec term, one line each.

OpenSpec reuses words that mean something else in git, CI, and agent tooling. Each row gives the OpenSpec meaning. The last column links to more detail where available.

| Term | Definition | More |
|---|---|---|
| **Apply** | Implement the tasks in a change proposal. Skill: `sa-implement`. | [Apply a change](skills.md#sa-implement) |
| **Archive** | Complete a change proposal: merge its deltas into the main specs and move its folder to `changes/archive/`. | [Quickstart](../start/quickstart.md) |
| **Audit** | Before the pull request, check that a change proposal's implementation matches its artifacts (specs, tasks, design), without running or editing anything, and report drift between spec and code. Skill: `sa-audit` (the `verify` workflow). | [Skills](skills.md#sa-audit) |
| **Artifact** | A planning document inside a change proposal: `proposal.md`, delta specs, `design.md`, `tasks.md`. Not a build output. | [Artifacts](schemas/spec-driven/index.md#artifacts) |
| **Capability** | One behavior area of your system. Each has one spec at `specs/<capability>/spec.md`. | [Capabilities](schemas/spec-driven/index.md#proposalmd) |
| **Change proposal** | One unit of work: a folder under `changes/<name>/` holding its planning artifacts. Often shortened to "change". Not a git commit. | [Propose](../start/quickstart.md#step-2-propose) |
| **Command** | In OpenSpec 1.x, a typed entry point for a workflow (`/opsx:propose`, `/opsx-propose`). OpenSpec 2.0 installs skills only. | [Supported tools](supported-tools.md) |
| **Continue** | Create the next planning artifact for an existing change proposal. Skill: `sa-continue-change`. | [Skills](skills.md) |
| **Delivery** | In 1.x, how workflows were installed: as skills, commands, or both. Retired in 2.0. | [Upgrade to 2.0](../help/upgrade-to-2.md) |
| **Delta spec** | A spec inside a change proposal listing only what changes, under `ADDED`, `MODIFIED`, `REMOVED`, and `RENAMED` headers. | [Delta specs](schemas/spec-driven/index.md#delta-specs-specmd) |
| **Explore** | Think an idea through with the agent before proposing. Writes no code. Skill: `sa-explore`. | [Explore an idea](skills.md#sa-explore) |
| **Fast-forward** | Create a change proposal with every planning artifact in one pass, ready to implement. Skill: `sa-ff-change`. Not a git fast-forward. | [Skills](skills.md) |
| **Legacy workflow** | The pre-OPSX `/openspec:*` commands. |  |
| **Loop** | The cycle a change proposal moves through: explore, propose, review, apply, archive. | [Quickstart](../start/quickstart.md) |
| **Main specs** | The `specs/` tree: the current, agreed behavior of your system. Archiving merges deltas into it. A capability with no spec yet gets one from its `ADDED` requirements. | [Archive](../start/quickstart.md#step-5-archive) |
| **Metarepo** | A repository that contains others, each with its own Git history, and holds the planning they share. | [Set up your project](../start/setup.md#plan-for-several-packages-or-repositories) |
| **OpenSpec root** | The folder with `specagile/` (and its `specs/` and `changes/`) a command operates on: the nearest one, from the folder you run it in and up. | [Set up your project](../start/setup.md#plan-for-several-packages-or-repositories) |
| **OPSX** | The current OpenSpec workflow system. Its 1.x commands used the `/opsx:` prefix. |  |
| **Preset** | A shared OpenSpec setup that a project links: a schema, plus any context, rules, guidance, and lifecycle actions. | [Presets](../customize/presets.md) |
| **Preset collection** | A git repo or folder that holds presets and the schemas they use. | [Presets](../customize/presets.md) |
| **Profile** | Which workflows init installs: `core` or `custom`. | [Profiles](../customize/profiles.md) |
| **Propose** | Create a change proposal and generate all its planning artifacts in one step. Skill: `sa-propose`. | [Quickstart](../start/quickstart.md) |
| **Requirement** | One behavior the system must have, written with SHALL: `### Requirement:` in a spec. | [Delta specs](schemas/spec-driven/index.md#delta-specs-specmd) |
| **Scenario** | A testable example under a requirement, in WHEN/THEN form. | [Delta specs](schemas/spec-driven/index.md#delta-specs-specmd) |
| **Schema** | The definition of which artifacts a change proposal produces, and in what order. Not JSON Schema. | [Schemas](schemas/index.md) |
| **Skill** | A workflow's instructions, installed where your AI tool reads them (`.agents/skills/`, ...). | [Skills](skills.md) |
| **Spec** | A file describing how one capability behaves today, at `specs/<capability>/spec.md`. | [Archive](../start/quickstart.md#step-5-archive) |
| **spec-driven** | The default schema: proposal, then delta specs, then design, then tasks. | [spec-driven](schemas/spec-driven/index.md) |
| **Store** | In earlier versions, a planning repo registered on your machine. SpecAgile has no stores now. | [Move off stores](../help/move-off-stores.md) |
| **Sync** | Merge implemented deltas into the main specs without archiving. Skill: `sa-sync-specs`. | [Skills](skills.md) |
| **Template** | The starting content a schema gives each artifact. | [Schemas](../customize/schemas.md) |
| **Update** | As a skill (`sa-update-change`): revise a change proposal's planning artifacts. As a CLI command (`specagile update`): refresh OpenSpec's installed files. | [Update a change](skills.md#sa-update-change), [CLI](cli.md) |
| **Workflow** | A named OpenSpec action (propose, apply, archive, ...), installed into your AI tool as a skill. | [Set up your project](../start/setup.md) |
| **Workset** | A personal, local group of folders opened together in one tool. Nothing is shared. | [Worksets (beta)](../multi-repo/worksets.md) |
