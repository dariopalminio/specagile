# Worksets (beta)

> Open several folders together in one editor window, so your agent sees all of them.

Some work needs more than one folder. A feature touches the web app and the API, or the code is in one repo and the specs it follows are in another. An agent started in one repo can read and grep that repo and nothing else, so it works from half the picture.

A workset is a saved, named list of folders you open together.

## How it works

- **What it is**: a named list of folders, saved on your machine only. Nothing is written into the member folders, and nothing is committed.
- **What opening does**: OpenSpec generates a `.code-workspace` file from the list and launches your editor on it. Every member folder sits in one window.
- **What you get**: your editor's search, and any agent you run inside that window, can read every member folder.
- **What it doesn't change**: which project a command uses. That is still the nearest one, from the folder you run it in. See [Set up your project](../start/setup.md#plan-for-several-packages-or-repositories).

## Set it up

1. **Save the workset** (once per machine). List the folders as members, and the tool to open them with:

   ```bash
   # save a named list of folders you open together
   specagile workset create platform \
     --member ~/src/web-app \
     --member ~/src/api-server \
     --tool code
   ```

   ```yaml
   Saved workset 'platform' (2 members) to your machine.
   Open it any time with: specagile workset open platform
   ```

2. **Open it** whenever you start work:

   ```bash
   # open every member in one VS Code window
   specagile workset open platform
   ```

`specagile workset list` shows what you saved, and `specagile workset remove <name>` deletes a workset without touching the member folders:

```yaml
platform  (opens in VS Code)
  web-app     /Users/you/src/web-app
  api-server  /Users/you/src/api-server
```

## Use it: one change, two folders

Say the `add-login` change is planned in `web-app`, and it also needs work in `api-server`. Open the `platform` workset and ask your agent to implement the change. In that one session it can:

- read `web-app/changes/add-login/` and the specs next to it
- edit the code in both repos
- run `specagile` commands from inside `web-app`, the project that has the plan

Without the workset, the agent only sees whichever folder it was started in.

If the repos share their planning all the time, put it in a repository that contains them instead: [Set up your project](../start/setup.md#plan-for-several-packages-or-repositories) shows how. Every command then finds it, with nothing to open.

## Tools out of the box

- **VS Code** (`--tool code`) and **Cursor** (`--tool cursor`): built in. Each opens one window with every member folder.
- **Claude Code and Codex in the terminal**: temporarily disabled as workset openers while that flow is reworked. `--tool claude` or `--tool codex` stops with an error that says so and points you to VS Code or Cursor.
- **Other editors**: add them under the `openers` key in [CLI settings (config.json)](../reference/configuration/config-json.md).
