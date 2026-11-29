# Refactor: <short name>

Source: <issue link or docs/issues/ file | rule id | exception | duplicate | size | dead code | review>

## What is wrong

What the code does today and which rule or ADR it breaks. Every place it
appears (file and line), not only the one that was reported.

## Target shape

What it should look like when done, and what it follows: the template, an
ADR, or an existing shared module. For a duplicate: the one name it gets,
where it lives, what it covers (only what today's callers use), and why it
passes the merge gate (copy count or same reason to change, the owner, no
caller-specific switch).

## Behaviour that must not change

Each observable behaviour, the test that holds it (existing, or added in
the first step), and the break that test was seen to catch on the old code:

- <behaviour> — <test file / test name> — seen failing on: <the break>

## Not in this refactor

Behaviour changes, bugs found on the way, places deliberately left (with
why). Bugs go to their own change.

## Steps

Each step passes the check and the tests above, and can be reviewed alone.

1. Pin: add the missing tests; they pass on the current code, and each
   was seen failing once on a deliberate break.
2. Add the new home: <shared function / component / split file>.
3. Move callers one at a time: <caller list>.
4. Delete the old copies.

## Done when

- the project's check passes;
- the tests above pass, unchanged;
- no copy of the old code is left (search: `<command>`);
- exceptions removed from `.conventions/rules.json`: <list or none>.
