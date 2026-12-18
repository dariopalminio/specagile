# SpecAgile skills for skills.sh

Install the SpecAgile workflow skills into any [skills.sh](https://skills.sh)-compatible agent:

```bash
npx skills add dariopalminio/specagile
```

Each `sa-*/SKILL.md` here, and the `specagile` router with its `references/`,
is the same skill `specagile init` installs in a project. `specagile init` and
`specagile update` install the copy that comes with the CLI, and record
global installs as this folder at the release's tag (`v<version>`), so
`npx skills update -g` can follow them: each release needs that tag on a commit
whose folder matches the package. The skills drive the `specagile` CLI, so for
the full setup (CLI + the `specs/`, `changes/` and `specagile/` project
folders) run:

```bash
npx specagile@latest init
```

They are named `sa-*` and `specagile`, so OpenSpec's `openspec-*` skills and its
`openspec` router can sit beside them.

> These files are generated from the skill templates — do not edit by hand. Run
> `pnpm build && pnpm generate:skills` after changing a template;
> `skillssh-parity.test.ts` fails if they drift.
