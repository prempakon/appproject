# `.conventions/rules.json`

One file per independently built half. `prove.py` reads `check` and `rules`;
add-unit and change-unit read `units` and `templates`. Other keys are free:
the project may add what its own checks read.

```json
{
  "version": 1,
  "check": ["make", "check"],
  "shared": "../docs/adr/0004-error-body.md",
  "units": {
    "kind": "module",
    "at": "services/{name}",
    "shared": ["lib/"],
    "wiring": ["cmd/server/wiring.go"]
  },
  "templates": [{"name": "lean-module", "dir": ".conventions/templates/lean-module", "like": "services/tag"}],
  "rules": [
    {
      "id": "no-cross-module-import",
      "statement": "A service never imports another service; it declares an interface and wiring passes the implementation.",
      "adr": "docs/adr/0002-layout.md",
      "enforcer": {"tool": "golangci-lint depguard", "version": "2.1.6", "docs": "https://golangci-lint.run/...", "at": ".golangci.yml"},
      "violation": [
        {"path": "services/tag/zz_probe.go", "content": "package tag\n\nimport _ \"example.com/shop/services/order\"\n"}
      ],
      "legal": [
        {"path": "services/tag/zz_probe.go", "content": "package tag\n\nimport _ \"example.com/shop/lib/httpx\"\n"}
      ],
      "exceptions": [{"path": "services/legacy/", "reason": "ADR-0007", "expires": "2027-03-31"}]
    },
    {"id": "tenant-filter", "notApplicable": "single company, ADR-0001"},
    {"id": "pagination", "deferred": "lists stay under 200 rows; add cursor paging past that, ADR-0005"},
    {"id": "utc-storage", "proseOnly": "no tool sees which clock a value came from, ADR-0003"},
    {"id": "audit", "open": "who changed what is undecided: QUESTIONS.md Q2"}
  ]
}
```

- `shared`: a path, or a list of paths, to the root ADRs a half follows.
- `check`: the one command CI runs, as an argv list (or a shell string).
- `rules[].id`: kebab-case, printed by the enforcer on failure.
- `violation` / `legal`: every enforced rule needs both. A legal file that
  passes is what shows the check runs at all; without one, a tool that
  crashes on every input looks like it catches everything. Written by the owner's confirmation in step 2, each
  file alone into a scratch copy. Use a probe-looking name (`zz_probe`) so a
  leftover is obvious.
- `templates[].placeholder`: the name used inside the template
  (`sample-item`); add-unit renames every case form of it. `dir` is the
  unit folder itself, or a folder that mirrors project paths with the unit
  innermost.
- `templates[].sample`: a path, or a list of two when a probe must cross
  units; an entry may be `{"from": "migrations", "to": "src/migrations/x"}`
  to place one part of the template elsewhere. Only while no real unit
  exists. prove.py copies the
  template there, in the scratch copy only, so legal probes can land in a
  unit (`services/module/zz_probe.go`). Pick a path where the template
  builds unchanged, usually the template's own name. Drop it once a real
  unit exists and point the probes there.
- `proposed`: on any rule, while its decision awaits the owner
  (`"proposed": "QUESTIONS.md Q3"`); prove.py marks the rule unconfirmed.
- `exceptions`: existing code the owner chose to keep; each needs a reason
  that points to an ADR, and an `expires` date (`YYYY-MM-DD`) the owner
  picks. prove.py fails once it has passed: fix the code, or renew it in a
  new ADR. It also fails when the path (a glob) matches nothing: the code
  was fixed or moved, and a stale exception would hide the next violation
  written there. The same holds for `units.at`, `units.shared`,
  `units.wiring` and `enforcer.at`: after a rename they match nothing and
  the rules that read them check an empty set (`units.at` is skipped while
  a template `sample` stands in for the first unit). An exception meant to stay forever says so in its ADR and has no
  `expires`. A rule turned off has `notApplicable`, never a
  silent skip.
- `notApplicable` means the decision does not apply to this project (no
  tenants, no audit trail by design). A decision to have none ("no feature
  flags") is `notApplicable` with the ADR that says so; a decision to have
  something no check can see is `proseOnly`. `open` means it applies but is not
  decided yet; prove.py lists it as open, and the report names it. Never put
  an undecided topic under `notApplicable`.
- `deferred`: the decision is "not yet" — it applies, the owner chose to wait.
  Say what makes it due (a size, a second consumer). `proseOnly`: decided and
  recorded, but no check can see a violation, or it is set once in config
  (the stack, the database); say why. Both are listed by
  prove.py under their own names, never as caught. Every decision in an ADR
  has a rule entry: enforced, or one of these, or `open`. A decision that
  lives only in an ADR's prose is copied wrongly the first time it matters.
- `rules[].check`: optional, a command for this rule alone, used instead of
  the top-level `check` when proving it. For what is not a file in the tree,
  such as a commit message: the violation is a probe message file and the
  command lints it.
  ```json
  {"id": "commit-format", "statement": "Commit subjects are Conventional Commits in English.",
   "adr": "docs/adr/0008-git.md", "enforcer": {"tool": "commitlint", "at": ".commitlintrc.json"},
   "check": ["npx", "commitlint", "--edit", "zz_probe_msg"], "runs": ".husky/commit-msg",
   "violation": [{"path": "zz_probe_msg", "content": "added stuff\n"}],
   "legal": [{"path": "zz_probe_msg", "content": "feat: add stuff\n"}]}
  ```
  The hook or CI step that runs the same linter on real commits is what
  holds the rule; this command only proves the linter bites. `runs` names
  that hook or CI file, and prove.py fails the rule when it is missing. A
file is not enough when it needs the owner's yes to run (a hook path to
set, a CI workflow to adopt): until then the rule also carries `proposed`.
- Structure rules, present in every project unless `notApplicable`:
  `known-places` (a file outside unit, shared, wiring, migration and test
  places fails; root files, `docs/`, `.github/` and `.conventions/` are known
  places too) and `unit-shape` (a folder inside a unit that its template
  lacks fails; the check reads the template's tree).
  ```json
  {"id": "known-places", "statement": "Every file lives in a unit, shared code, wiring, migrations or tests.",
   "adr": "docs/adr/0002-layout.md",
   "violation": [{"path": "internal/helpers/zz_probe.go", "content": "package helpers\n"}],
   "legal": [{"path": "services/tag/zz_probe.go", "content": "package tag\n"}]},
  {"id": "unit-shape", "statement": "A unit has only the folders its template has.",
   "adr": "docs/adr/0002-layout.md",
   "violation": [{"path": "services/tag/zz_probe/x.go", "content": "package zz_probe\n"}],
   "legal": [{"path": "services/tag/domain/zz_probe.go", "content": "package domain\n"}]}
  ```
- Bump `version` only when a key changes meaning.
