# Move off stores

> SpecAgile has no stores. Where your planning goes now, and how to move a project over.

**In short:** a store was a planning repository registered on each machine. SpecAgile now plans in the repository you are in, or in one that contains it. Either clone your code repos inside the repository that was the store, or move its `specs/` and `changes/` into your code repo.

Nothing is deleted for you. The repository that was a store keeps every file, and it works as a normal SpecAgile project.

## Find out if this affects you

You used stores if any of these is true:

- A repo's `specagile/config.yaml` has a `store:` or a `references:` line.
- You passed `--store <id>` to commands, or asked your agent to.
- You ran `specagile config set defaultStore <id>`.

What happens with each one now:

| What you have | What SpecAgile does |
|---|---|
| `store:` in a repo with no `specs/` or `changes/` | Commands and `specagile init` stop with an error. Nothing is written. |
| `store:` in a repo with its own `specs/` or `changes/` | Ignored, with a warning. That repo already planned on its own. |
| `references:` | Ignored, with a warning. |
| `--store <id>`, or any `specagile store` command | Stops with an error. |
| `defaultStore` saved | Commands outside a project stop until you remove it. Inside a project it does nothing. |

## Before you start

1. Commit and push what is pending in the store, on every machine that has a checkout of it.
2. If a project used `checkout: dedicated`, each worktree had its own checkout of the store, often in `specagile/.local/`. Commit and push those too: they can hold planning that is nowhere else.
3. Update SpecAgile, then run `specagile update` in each project. It refreshes the skills, which no longer mention stores. It works in a repo that still has `store:`, and doesn't change its config.

Then pick one of the two ways below.

## Plan in the repository that contains the others

Choose this when several code repos share the plan. The repository that was the store becomes a metarepo: your code repos live inside it, each with its own Git history, and every command run in them uses its planning.

```text
team-plans/            the repository that was the store
├── specs/
├── changes/
├── specagile/config.yaml
├── web-app/           a code repo, cloned here
└── api-server/        another one
```

1. Clone the code repos inside it:

   ```bash
   cd team-plans
   git clone git@github.com:acme/web-app.git
   git clone git@github.com:acme/api-server.git
   ```

2. Tell the outer repository to leave them out. Add their folders to its `.gitignore`, then commit it:

   ```text
   /web-app/
   /api-server/
   ```

3. In each code repo, delete the `specagile/` folder that only pointed to the store, and commit that. While it is there, it is the nearest project, and commands stop:

   ```bash
   cd web-app
   git rm -r specagile
   git commit -m "Plan in the repository that contains this one"
   ```

   Keep any setting you still want, such as `context`, by moving it to `team-plans/specagile/config.yaml`.

4. Check it from a code repo. It lists the changes of `team-plans`:

   ```bash
   specagile list
   ```

Teammates do the same clones. Start your agent in the code repo as before: the workflows don't change.

## Plan in the code repo

Choose this when one repo used the store, or when each repo can own its part.

1. Copy `specs/` and `changes/` from the store to the root of the code repo. If several repos shared the store, copy to each one only what is about it.
2. In the repo's `specagile/config.yaml`, delete the `store:` line. If the store's own `config.yaml` had `context`, `rules` or other settings, copy them here.
3. Check it, then commit:

   ```bash
   specagile list
   git add specs changes specagile
   git commit -m "Plan in this repository"
   ```

## `references:`

Delete the key. It listed stores whose specs your agent could read, and there are no stores to look up. To let your agent read the specs of another repository, put both in the same metarepo, or open both folders with a [workset](../multi-repo/worksets.md).

## `defaultStore`

Remove it once on each machine:

```bash
specagile config unset defaultStore
```

## Clean up, if you want to

SpecAgile doesn't read any of this, and leaves it where it is. Delete it once everyone has moved:

- **The registry of stores**: the `stores` folder inside SpecAgile's data folder.

  | Platform | Folder |
  |---|---|
  | macOS, Linux | `~/.local/share/specagile/stores/` |
  | Windows | `%LOCALAPPDATA%\specagile\stores\` |

  With `XDG_DATA_HOME` set, it is `$XDG_DATA_HOME/specagile/stores/` on every platform.

- **`.openspec-store/`** in the repository that was the store.
- **`specagile/.local/`** in projects that used dedicated checkouts. Look for uncommitted or unpushed work in the checkouts inside it first.

Stores you use with OpenSpec (`openspec store`) are separate, and SpecAgile never touches them.

## Go back

Install the last version with stores, `npm install -g specagile@7.2.0`, and run `specagile update` in each project. The registry, the stores and the bindings are where they were, unless you deleted them.
