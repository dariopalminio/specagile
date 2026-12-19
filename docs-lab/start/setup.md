# Set up your project

> Add OpenSpec to a project: run init, see what it wrote, and adjust it.

## Pick where OpenSpec lives

- **In your repo (the default)**: specs and changes sit next to the code they describe and are versioned with it. The rest of this page follows this path.
- **In a folder that contains your packages or repositories**: one plan for all of them. [Plan for several packages or repositories](#plan-for-several-packages-or-repositories) shows how.

## Initialize your project

With the CLI installed ([Installation](installation.md)), run init at the root of your project. In your terminal:

```bash
cd <your-project>
specagile init
```

If prompted, select the coding tools you use. SpecAgile installs the skills they need.

**Breaking change for setup scripts.** In 2.0, `specagile init --tools claude` wrote skill files into a new repo. It now installs them on the machine by default. If your script commits skills for teammates or CI, use `specagile init --scope project --tools claude`.

With the skills on this machine, which is the default:

```
SpecAgile Setup Complete

Created: Claude Code
11 skills in ~/.agents/skills/ for every project on this machine
Config: specagile/config.yaml (schema: spec-driven)
```

To keep skills in the repo, run `specagile init --scope project` instead. Here’s an example with Claude Code.

```
SpecAgile Setup Complete

Created: Claude Code
11 skills in .agents/skills/ (also in .claude/skills/)
Config: specagile/config.yaml (schema: spec-driven)
```

If your tool runs in an IDE, restart it so it picks up the new skills.

Re-running init is safe:

- With skills in the project, tools you already set up print `Refreshed` instead of `Created`.
- Running init again with a new tool selected adds that tool.
- The `--tools` flag skips the picker ([CLI reference](../reference/cli.md)).

### Migrate an existing `project.md`

Init does not copy legacy `specagile/project.md` into `config.yaml` (an OpenSpec 0.x project kept it in `openspec/`; init moves it to `specagile/` first). It keeps the file and prints an AI-assisted migration request.

In your AI chat:

```
Review specagile/project.md and migrate its useful content to specagile/config.yaml.
Keep context concise: include only project-wide facts needed during artifact creation, apply, and archive.
Move artifact-specific guidance into rules for the matching artifacts.
Move guidance for apply or archive into the matching operations entry.
Leave out generic, outdated, or verbose material. Do not delete project.md.
```

Review `config.yaml`, then delete `project.md` when ready.

## What init installs

Every project gets three folders at the repo root: `specs/`, `changes/` and `specagile/`. Where the skills go depends on the choice you made:

| | On this machine | In this project |
|---|---|---|
| Skills | `~/.agents/skills/` in your home folder | `.agents/skills/` in the project |
| Links for tools that read their own folder | `~/.claude/skills/`, for example | `.claude/skills/`, for example |
| What you commit | `specs/`, `changes/`, `specagile/` | `specs/`, `changes/`, `specagile/`, the skills and tool entries |

The rest of this section describes a project install. [Install the skills once for every project](#install-the-skills-once-for-every-project) covers the machine-wide one.

Init also removes the command files earlier versions generated, and keeps any you edited. A project set up before 1.0 also has older leftovers: folders like `.claude/commands/openspec/`, and OpenSpec marker blocks in files like `CLAUDE.md` and `AGENTS.md`. An interactive init asks before removing them. With `--force`, with `--tools`, or in a non-interactive run, init removes them without asking, including any edits inside those blocks, so back them up first.

### The planning folders

Every artifact lives in three folders at the root of your project, named for what they hold rather than for the tool. Here's what that looks like:

```
specs/              your specs (empty for now)
changes/            in-motion changes (empty for now)
└── archive/        completed changes move here
specagile/
└── config.yaml     project settings and context for the AI
```

A folder counts as a SpecAgile project when it has `specagile/` with its config, or `specagile/` next to `specs/` or `changes/`. A `specs/` folder alone does not, so a repo that keeps its tests in `specs/` is not taken for one. A project set up with OpenSpec or an earlier SpecAgile keeps everything in `openspec/`: `specagile update` moves it (see [Move to the SpecAgile layout](../help/move-to-the-specagile-layout.md)).

[Project config](../customize/project-config.md) covers `config.yaml`.

### The workflow files (skills)

These are the OpenSpec workflows, the actions you'll use as you work. Here they are as installed skills, in the shared `.agents/skills/` folder:

```
.agents/skills/
├── specagile/               ask for anything; it picks the skill
├── sa-explore/              think through an idea first
├── sa-propose/              propose a change
├── sa-specify/              write a change's proposal and specs
├── sa-plan/                 design a specified change
├── sa-tasks/                write a specified change's tasks
├── sa-implement/         implement a change's tasks
├── sa-audit/         audit a change against its plan before the PR
├── sa-update-change/        revise a change's plan
├── sa-sync-specs/           sync a change's spec updates into specs/
├── sa-archive/       move a finished change to the archive
└── sa-bulk-archive-change/  archive several changes at once (not included by default)
```

This is the default set plus one optional workflow, and the `specagile` router, which comes with every profile. [Profiles](../customize/profiles.md) lists all fifteen workflows.

Each skill is written once, here, no matter how many tools you set up. A tool that doesn't read `.agents/skills/` (Claude Code, Kiro, and others) gets a link to each skill in its own folder, such as `.claude/skills/sa-propose`. Windows project installs use copies that Git can carry to another checkout. [Supported tools](../reference/supported-tools.md#where-skills-go) shows the layout and which tools get links.

Each workflow is a **skill**: instructions your agent picks up when you ask for the work, or that you invoke by name (`/sa-implement` in Claude Code, `$sa-implement` in Codex). [Supported tools](../reference/supported-tools.md#support-matrix) shows the spelling for each tool.

OpenSpec 1.x also wrote a command file per workflow (`/opsx:apply`). OpenSpec 2.0 installs skills only. [Upgrade to 2.0](../help/upgrade-to-2.md) covers what changes.

#### Change what gets installed

The interactive picker changes the workflow set ([Profiles](../customize/profiles.md)). In your terminal:

```bash
specagile config profile
```

Answering yes to "Apply changes to this project now?" applies it on the spot. Other projects pick it up on their next `specagile update`. The setting is global, per machine.

#### Claude Code doesn't show the workflows

Claude Code loads OpenSpec skills from `.claude/skills/sa-*`, which link to `.agents/skills/sa-*`. If they are missing, refresh the project. In your terminal:

```bash
specagile update
```

Restart Claude Code, then run `/sa-propose` in its chat. If only some workflows are missing, [change your profile](../customize/profiles.md#expanding-the-set-optional-workflows).

### Install the skills once for every project

New projects use the skills on your machine. To add a tool later, run:

```bash
specagile init --scope global --tools claude
```

Run `specagile update` to refresh the skills for your [workflow profile](../customize/profiles.md). If you downgrade the CLI, update installs that version’s instructions.

#### Move an existing project to the global skills

1. Save any edits to built-in skills, and move out any file you added inside a built-in skill folder: update replaces those folders whole. Put team guidance under `rules` or `context` in `specagile/config.yaml`, or give a custom skill its own name.
2. Run `specagile init --scope global` to install the skills on your machine and remove the repo copies.
3. Commit the removals and any config changes. After pulling, teammates run `specagile update` and follow the prompts.

Keep project skills for GitHub’s hosted Copilot agent. It can read committed files, but it can’t read your home folder. CI jobs that only run `specagile validate` don’t need skills. For jobs that install them, see [SPECAGILE_SKILLS_SCOPE](../reference/configuration/environment-variables.md#specagile_skills_scope).

## Plan for several packages or repositories

Commands use the nearest project: the closest folder with `specagile/`, starting where you run them and going up. So the planning goes in the folder that contains everything it is about.

**A monorepo.** Run `specagile init` at the root. From any package inside it, commands use that planning.

**Several repositories that share a plan.** Put them in a *metarepo*: a repository with the planning, and your code repos cloned inside it.

```text
shop/                  a repository of its own, with the planning
├── specs/
├── changes/
├── specagile/config.yaml
├── web-app/           a code repo, with its own Git history
└── api-server/        another one
```

```bash
# create it, and clone the code repos inside
mkdir shop && cd shop
git init
specagile init
git clone git@github.com:acme/web-app.git
git clone git@github.com:acme/api-server.git

# leave the code repos out of the outer repository
printf '/web-app/\n/api-server/\n' >> .gitignore
```

Run `specagile list` in `web-app`, or ask your agent for a change there: both use the planning of `shop`. It is shared like any repository, with commits, pushes and pull requests.

A code repo with its own `specagile/` keeps planning on its own, because that folder is nearer. One cloned outside the metarepo doesn't find its planning: clone it inside.

Setup is done. The [Quickstart](quickstart.md) takes your first change from here.
