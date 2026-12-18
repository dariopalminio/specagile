---
name: specagile
description: The starting point for anything OpenSpec. Use for any edit to specagile/config.yaml, even a single rule. Use when the user asks for OpenSpec work without naming a skill, is unsure how to do something in OpenSpec, asks where a change stands or what to do next, or asks for several OpenSpec steps at once. Also use when the user says "specagile" and no more specific OpenSpec skill fits.
allowed-tools: Bash(specagile:*)
license: MIT
compatibility: Requires specagile CLI.
metadata:
  author: openspec
  version: "1.0"
  references: "28f13115b49b"
---

OpenSpec helps people and coding agents agree on what software should do, and keeps that agreement true as the code changes. Each change is planned as an update to the specs, reviewed before code is written, and merged into them once it is built.

Use the reference or workflow skill that matches the request.

**How OpenSpec fits together**

- `specs/` says how the system behaves today.
- `changes/<name>/` holds one planned change: its proposal, spec updates, design and tasks.
- A change usually goes: explore (optional), propose (or, one stage at a time, specify, plan and tasks), apply, verify (an optional audit before the pull request), archive. Archiving updates the specs and moves the change to `changes/archive/`.

**Project check:** General help, setup, and troubleshooting (`references/answers.md`) do not require a project root. For project-specific requests, check the root before answering, deciding whether OpenSpec applies, or choosing a workflow: run `specagile list --json` (with `--store <id>` when a store is selected). Read the JSON even if the command exits non-zero.

If an OpenSpec JSON error has `recovery: agent`, follow its `fix`, tell the user what you did, and retry the failed command. If recovery fails or requires permissions you don't have, stop and report the error. If `recovery: user`, stop and show the user the error and its fix.

If `root` is an object, continue. If `"root": null`, check the status before assuming the project is uninitialized. Commands such as `specagile new change` can create a root as a side effect.

If `"root": null` and a `status` error message starts with `Declared in` or `Invalid store declaration in` and names this project's `specagile/config.yaml` (or `config.yml`), the project uses OpenSpec but its declared store cannot be resolved. Stop and show the user that error's `message` and `fix`. Do not follow the branches below.

Otherwise, with no root, what happens next depends on how this workflow was reached:

- **Auto-selected**: you chose this workflow yourself, without the user naming OpenSpec, naming this skill, or invoking this skill by name. Stop using OpenSpec and answer the request normally, as you would with no OpenSpec installed. Do not ask them to set anything up and do not mention OpenSpec setup.
- **Explicit OpenSpec request**: the user named OpenSpec, named this skill, or invoked this skill by name. Stop and ask how to proceed: set this project up (`specagile init`), target a store they already have (`--store <id>`), or continue without OpenSpec for this request. Wait for their answer.

In both branches, never create the root as a side effect: do not run `specagile init` until the user asks for it, do not hand-create `specagile/`, `specs/` or `changes/` files, and do not let a command create it.

**Read the matching reference**

- Status or next steps → `references/where-things-stand.md`
- Writing or editing project guidance in `specagile/config.yaml` or `config.yml` → `references/project-config.md`
- General help, setup, lifecycle actions or troubleshooting → `references/answers.md`

**Pick the skill**

When the user asks for work, find the row that matches, then use that skill and follow its steps.

| The user wants to | Use |
|---|---|
| think an idea or problem through before deciding what to build | `sa-explore` |
| describe what to build and get the whole plan: proposal, specs, design, tasks | `sa-propose` |
| agree on what a change does first: write its proposal and specs, and stop before the plan | `sa-specify` |
| design how to build a change that is already specified | `sa-plan` |
| break a specified change into implementation tasks | `sa-tasks` |
| start a change and write its plan one artifact at a time | `sa-new-change` |
| write the next artifact of a change | `sa-continue-change` |
| write every remaining artifact of a change at once | `sa-ff-change` |
| revise the plan of an existing change | `sa-update-change` |
| implement the tasks of a change | `sa-implement` |
| audit a change against its artifacts before its pull request, read-only | `sa-audit` |
| update the main specs from a change and keep the change open | `sa-sync-specs` |
| finish a change and archive it | `sa-archive` |
| archive several finished changes at once | `sa-bulk-archive-change` |
| take a guided first run through OpenSpec | `sa-onboard` |

- If the request could mean more than one row, ask which, naming the choices.
- If the required skill is unavailable, stop at that step and tell the user which skill to add using `specagile config profile`, then `specagile update`. Do not substitute another workflow unless the user explicitly requests an alternative.

**Several steps at once**

For requests with several steps, such as "implement this change, then archive it", run them in order, one skill at a time. Follow each skill's instructions and finish it before starting the next. Stop if a skill needs user input or is unavailable, and explain what remains. If you know a later skill is unavailable, mention it before starting.
