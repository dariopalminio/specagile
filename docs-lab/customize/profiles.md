# Profiles

> Choose which workflows are installed.

A profile is your preference for which OpenSpec workflows (the [skills](../start/setup.md#the-workflow-files-skills) in your AI tool) are installed across your machine. The default profile is `core`, which has every workflow. Leave some out and your selection is saved as the `custom` profile.

## The core set

The `core` profile installs all ten workflows, covering the whole loop from idea to archive:

| Workflow | What it's for |
|---|---|
| [`explore`](../reference/skills.md#sa-explore) | Think through an idea before it becomes a change proposal |
| [`propose`](../reference/skills.md#sa-propose) | Create a change proposal and generate all its planning artifacts in one step |
| [`specify`](../reference/skills.md#sa-specify) | Write a change proposal's specification (proposal and spec deltas), stopping before the technical plan |
| [`plan`](../reference/skills.md#sa-plan) | Create or revise the technical design of a change proposal whose specification is complete |
| [`tasks`](../reference/skills.md#sa-tasks) | Create or revise the tasks of a specified change proposal, leaving it ready to implement |
| [`apply`](../reference/skills.md#sa-implement) | Implement a change proposal's tasks |
| [`verify`](../reference/skills.md#sa-audit) | Audit a change proposal against its artifacts before the pull request (installs `sa-audit`) |
| [`update`](../reference/skills.md#sa-update-change) | Revise a change proposal's existing planning artifacts |
| [`sync`](../reference/skills.md#sa-sync-specs) | Merge a change proposal's spec updates into `specs/` without archiving it |
| [`archive`](../reference/skills.md#sa-archive) | Move a finished change proposal to the archive |

Each links to its full contract: arguments, what it creates, and what it responds with.

`specify`, `plan` and `tasks` split what `propose` does in one step into three stages: agree on *what* the change does, then design *how* to build it, then break it into tasks, then `apply`. Use `propose` when you don't need the pauses in between.

`verify` comes installed so the audit is at hand before the pull request, but running it stays your call: nothing in the flow requires it, and `archive` makes its own checks.

Every profile also gets the [`specagile`](../reference/skills.md#specagile) skill, the router you can ask for anything. It isn't a workflow you pick, so it isn't in the list or the picker. It's installed as long as the profile has at least one workflow.

## Leave workflows out

If you don't use some of the ten, run the interactive picker and uncheck them:

```bash
specagile config profile
```

The picker lists the ten workflows as checkboxes, with the installed ones checked. Any selection that isn't all ten is saved as the `custom` profile. `archive` brings `sync` with it, because it uses that skill to update the specs.

A `custom` profile saved before `tasks` or `verify` joined the core set does not get them: check them in the picker, or reset with `specagile config profile core`.

## Retired workflows

SpecAgile 8 and earlier also had five optional workflows. SpecAgile 9 no longer includes them, because the ten above do the same work:

| Workflow | Skill it installed | Use instead |
|---|---|---|
| `new` | `sa-new-change` | [`sa-specify`](../reference/skills.md#sa-specify) or [`sa-propose`](../reference/skills.md#sa-propose), which create the change proposal |
| `continue` | `sa-continue-change` | [`sa-specify`](../reference/skills.md#sa-specify), [`sa-plan`](../reference/skills.md#sa-plan) and [`sa-tasks`](../reference/skills.md#sa-tasks), one stage at a time |
| `ff` | `sa-ff-change` | [`sa-propose`](../reference/skills.md#sa-propose) |
| `bulk-archive` | `sa-bulk-archive-change` | [`sa-archive`](../reference/skills.md#sa-archive), once per change proposal |
| `onboard` | `sa-onboard` | [`specagile`](../reference/skills.md#specagile), the router, and the [Quickstart](../start/quickstart.md) |

A change proposal you started with one of them goes on with the others. The CLI didn't change: `specagile new change` still creates an empty one.

If you had any of them installed:

- **`specagile update` removes those skills** and names each one. In a project it removes them edited or not, as it does with any skill your profile leaves out. For the skills on your machine, it asks before removing an edited one. To keep an edited skill, copy it under another name before you update. `specagile update --dry-run` shows what will go.
- **A `custom` profile that has them keeps working** with its other workflows. `specagile init` and `specagile update` say which ones no longer exist and what to use instead, and leave the saved profile as it is. If it has nothing else, the core set is used.
- **To take them out of the profile**, run `specagile config profile` and confirm your selection, even without changing it.

## Delivery (retired in 2.0)

OpenSpec 2.0 installs skills only, so the `delivery` setting no longer changes anything. An existing value is kept. `specagile config set delivery <value>` still saves the value, and prints a note that it has no effect.

In 1.x, delivery chose between skills, commands, or both. [Upgrade to 2.0](../help/upgrade-to-2.md) covers what happens to command files.

## Switching profiles

Switching is two steps: change the profile on your machine, then update each project to apply it.

1. Change the profile:

   ```bash
   specagile config profile        # interactive
   specagile config profile core   # reset to the core ten
   ```

2. Run the update in each project you work in:

   ```bash
   specagile update
   ```

When your current directory is an existing OpenSpec project, the interactive flow offers to run step 2 there for you.
