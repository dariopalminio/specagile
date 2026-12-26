# Upgrade to 2.0

> What changes in OpenSpec 2.0, and how to move a project over.

> [!NOTE]
> This page keeps the paths of the former layout, where everything lived in `openspec/`. SpecAgile now keeps `specs/`, `changes/` and `specagile/` at the project root: see [Move to the SpecAgile layout](move-to-the-specagile-layout.md).

Already on 2.0? [Upgrade to 2.1](upgrade-to-2-1.md) is the short page you need.

To upgrade from 1.x, update the CLI, then run `specagile update` in each project. OpenSpec refreshes its built-in skills and removes old generated commands. It keeps command files you edited.

> [!WARNING]
> `update` replaces each built-in skill folder in `.agents/skills/` whole and keeps no copy. An edit you made inside one, and any file you added to it, is removed without a message. Save them first: [Skills you customized](#skills-you-customized). `specagile update --dry-run` shows what will change.

## What changes

| | 1.x | 2.0 |
|---|---|---|
| Where skills live | A copy in each tool's own folder | One copy in `.agents/skills/`, with links for tools that need them |
| Command files (`/opsx:propose`) | Installed beside the skills | Gone. Use the skills, which do the same work |
| The `delivery` setting | Skills, commands, or both | Retired: everything is skills |
| Amazon Q Developer | Prompt files and skills | Retired: it can't load skills. `update` removes its OpenSpec files; use Kiro |

[Supported tools](../reference/supported-tools.md#where-skills-go) shows the new layout and which tools get links.

## Upgrade a project

Commit your work first, so you can go back to it. That commit is also the only copy of any edit you made inside a skill in `.agents/skills/`. `git stash` can't hold the upgrade itself, because git can't stash a folder that became a link.

**1. Update the CLI** the way you installed it ([Updating](../start/installation.md#updating)).

**2. Run update in each project.** In your terminal:

```bash
specagile update
```

In a terminal it asks where to keep the skills. [Upgrade to 2.1](upgrade-to-2-1.md) covers both answers.

**3. Commit the result.**

Running `update` again changes nothing.

## What update does

- **Project skills**: the installer writes to `.agents/skills/` and places each skill where the chosen tools can read it. On Windows it uses copies.
- **Old skill copies**: the copies earlier versions wrote into each tool's folder are removed.
- **Command files**: the command files earlier versions generated are removed.
- **Old commands you edited**: update keeps them and lists them for review.
- **Skills OpenSpec installs**: refreshed in place, as every 1.x update did. An edit inside one is replaced.
- **Links**: never followed out of the project.
- **Global skills**: updated only if the project uses global skills.
- **Other changes outside the project**: `update` may change your global config and list of known projects. It removes old OpenSpec prompts in `~/.codex/prompts/` only with `--force` or your confirmation.

## Old commands and their skills

Seven of the 1.x commands have a skill with the same instructions. SpecAgile has none for the other five, and the table says what to use instead ([Retired workflows](../customize/profiles.md#retired-workflows)):

| 1.x command | Skill |
|---|---|
| `/opsx:propose` | `sa-propose` |
| `/opsx:explore` | `sa-explore` |
| `/opsx:apply` | `sa-implement` |
| `/opsx:update` | `sa-update-change` |
| `/opsx:sync` | `sa-sync-specs` |
| `/opsx:archive` | `sa-archive` |
| `/opsx:new` | None. Use `sa-specify` or `sa-propose` |
| `/opsx:continue` | None. Use `sa-specify`, `sa-plan` and `sa-tasks` |
| `/opsx:ff` | None. Use `sa-propose` |
| `/opsx:verify` | `sa-audit` |
| `/opsx:bulk-archive` | None. Use `sa-archive`, once per change |
| `/opsx:onboard` | None. Use `specagile`, the router |

You can also ask for the work ("propose a change to add dark mode"). To invoke a skill by name, type `/sa-propose` in Claude Code and most other tools, or `$sa-propose` in Codex. [Supported tools](../reference/supported-tools.md#support-matrix) lists the spelling for each tool.

## Command files you edited

`update` removes only command files that match what OpenSpec generated. It keeps one you changed and lists it:

```
Kept 1 command file that does not match what OpenSpec generated (likely edited):
  .claude/commands/opsx/apply.md
Move anything worth keeping into the skill, then delete by hand.
```

Your tool may still show a kept file as a command. Delete it once you've moved what you need.

A project set up before 1.0 has older files, such as `.claude/commands/openspec/`. When they're unchanged from an earlier release, `update` removes them without asking. Otherwise it asks first, and a non-interactive run leaves them alone. With `--force` it removes them without asking, edited or not, so back them up first.

## Skills you customized

Save edits to built-in skills before updating, along with any file you added inside a built-in skill folder. OpenSpec replaces each of those folders with the instructions for your CLI’s version.

To keep a customization across updates, put it somewhere `update` doesn't write:

- **Project instructions**: `context` and `rules` in `openspec/config.yaml` give the agent your instructions without editing a skill ([Project config](../customize/project-config.md)).
- **A skill of your own**: a skill with a different name from any built-in, such as `.agents/skills/team-propose/`. `update` never touches it.

## Set up Windows for committed links

The links are committed like any other file. A teammate on Windows needs two settings to check them out as links:

**1. Turn on links in git.** In your terminal:

```bash
git config --global core.symlinks true
```

Or clone with `git clone -c core.symlinks=true <url>`.

**2. Turn on Developer Mode** in Windows settings, so links can be created.

Without these, each link checks out as a small text file. `specagile update` replaces it with a plain copy of the skill.

## Link a tool that OpenSpec doesn't

Most tools read `.agents/skills/` directly. If yours reads only its own folder, [Link another tool](../reference/supported-tools.md#link-another-tool) shows the one command to point it at the shared copy.

## Teams on mixed versions

Upgrade the team’s CLIs before switching a repo to global skills. Earlier CLIs only understand project skills. If teammates run different releases against the same installed skills, each update restores the instructions from that CLI’s own version.

## Skills you already installed globally

**Installed the official skills with `npx skills add`?** Keep that install and run `specagile update`. It refreshes the built-in workflows for your profile.

**Set up global skills by hand?** Save any edits and move custom skills to their own names. Remove any links you made from the repo to your home folder before switching. Use `specagile init --scope global --tools <id>` to set up the tool’s supported paths.

## Stay on 1.x

You don't have to upgrade yet. 1.x keeps working as it is. That is OpenSpec 1.x: SpecAgile starts at 2.0, so staying on 1.x means keeping OpenSpec and its `openspec` command. Pin it the way you installed it.

On npm, in your terminal:

```npm
npm install -g @fission-ai/openspec@1
```

With OpenSpec's standalone install, name the release:

```bash
curl -fsSL https://openspec.dev/cli/install.sh | OPENSPEC_VERSION=v1.17.0 sh
```

On Windows (PowerShell):

```powershell
$env:OPENSPEC_VERSION = 'v1.17.0'
irm https://openspec.dev/cli/install.ps1 | iex
```

When `openspec update` offers to upgrade the CLI, decline. To stop the offer, set `OPENSPEC_NO_UPDATE_CHECK=1`.
