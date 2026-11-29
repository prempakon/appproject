---
name: change-unit
description: >-
  Change a unit that already exists — a module, feature, route, screen or job —
  the way that unit already does it, and say when it has outgrown its shape.
  Use it for every change to what an existing feature does, however small
  (even when the request is one sentence of business rule, like "cancel at
  least 2 hours before" or "customers can cancel unless it has shipped"):
  a new function, field, endpoint, rule, limit, validation, search, filter or
  state, even a one-liner, because a small change is where a second way of
  doing things slips in. Use it too when the user asks whether a unit is too
  big or needs refactoring or splitting. Works in any language or project
  type. Triggers include "add a cancel endpoint to orders", "customers need a
  phone number", "refuse an order over the limit", "add removeLine to the
  cart", "let catalog search by name", "is this module getting too big",
  "เพิ่ม endpoint", "เพิ่ม field", "เพิ่มเงื่อนไข", "แก้ให้ค้นหาได้",
  "module นี้ควร refactor ไหม". Not for a brand-new unit (add-unit), for
  deciding conventions (conventions), for restructuring code without
  changing what it does (refactor), or for fixing a bug where behaviour
  should stay as specified.
---

# Change a unit

## 1. Read the record and the unit

Read `.conventions/rules.json`, every ADR it names that touches the change
(deletes, time, money, errors, auth, data ownership), `QUESTIONS.md` if
present, `AGENTS.md`, `GLOSSARY.md` (or `CONTEXT.md`) if present, and the whole unit being
changed. A change that looks like a small sibling can still cross an ADR: a
"cancel" that hard-deletes in a project that decided to keep history is the
common one. Follow the ADR, not the sibling. If there is no `.conventions/`,
follow the unit's own existing pattern and say that nothing records it.

If the change needs a decision the conventions do not make (the first soft
delete, the first public route, a new shared value), hand that point to
conventions ("Deciding one point"); in a project set up small this is the
normal way decisions get made. Stop and ask at once only when a wrong
guess means tearing work out later (money, deleting data, permissions, a
schema, a public contract). Otherwise, and whenever the owner cannot be
asked, keep going with the narrowest local choice (a plain error inside the unit, no new shared type),
mark it with a comment naming the missing decision, and list it in the
report for conventions, where the open points are asked together once the
work is done. A rule that points to a file that does not exist
(`QUESTIONS.md Q1`) is reported, not guessed around.

## 2. Find the pattern

Find the closest thing the unit already does (an existing endpoint, field,
rule) and follow its path through every layer it touches. The change should
look like a sibling of it. If the unit does the same thing two ways, follow
the way the ADRs or rules name; if neither does, ask which, and suggest
recording the answer through conventions. If the unit has nothing like the
change yet (its first validation, its first error), follow the template and
the ADRs; with neither, it is a missing decision (step 1).

Before writing a helper, component, hook or type, search the shared places
(`units.shared`) for one that does it and use it. If the same code exists
only inside another unit, do not copy it: offer the refactor skill to move
it to shared first; if the owner wants the change now, copy once, mark the
copy with a comment naming the original, and list it in the report.

## 3. Change

Make the change in every place the sibling touches: code, migration, tests,
error codes, permissions, API spec, copy. Do not reach into another unit's
internals; use the boundary the rules name.

## 4. Health

Say plainly if the unit has outgrown its shape: it now holds real business
rules in a shape the conventions call "lean", it talks to many other units,
or one file carries most of it. Recommend the move; do not do it unasked.
When the owner wants it done, that is the refactor skill.

## 5. Check

Run the project's `check`; it must pass. Fix the code, never the rule: this
skill never edits `.conventions/`, `docs/adr/`, `AGENTS.md` or `CLAUDE.md`.
Then read each rule that no check enforces (`proseOnly`, `open`,
`deferred`, and anything marked `proposed`) against the diff and say, per
rule, whether the change keeps it. Report what changed, the check result,
those verdicts, and every choice the record did not settle.
