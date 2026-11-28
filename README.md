# brief-linter

A requester runs one command on a draft brief and gets every rule it breaks, the one-line
fix, and why the rule exists — before the brief collects bad entries.

```
git clone https://github.com/veriton-dev/tm-brief-linter && cd tm-brief-linter
node brief-linter.mjs your-brief.md
```

Node 20+. No dependencies, no build, no config. `rules.json` sits beside the script.

## What it checks

15 rules, each traceable to the Taskmarket brand-kit fact sheet or to a failure visible on
the public board. Errors block a post; warnings are judgement calls.

| id | rule | severity |
| --- | --- | --- |
| TMB001 | brief is not a three-word stub | error |
| TMB002 | every deliverable names a file and a size | error |
| TMB003 | acceptance checklist of 3–5 yes/no lines | error |
| TMB004 | how entries are judged is stated | error |
| TMB005 | reward and currency stated (USDC on Base, OUSD on Tempo) | error |
| TMB006 | deadline or submission window stated | error |
| TMB007 | no banned hype or income framing | error |
| TMB008 | no invented user, reach or earnings numbers | error |
| TMB009 | licence terms for accepted work | warning |
| TMB010 | submission fields listed | error |
| TMB011 | no "pay first" deposit | error |
| TMB012 | no leftover placeholders | error |
| TMB013 | no shouting (caps, exclamation chains) | warning |
| TMB014 | originality / reuse stated | warning |
| TMB015 | an eligibility gate is stated as an audience | warning |

Every hit prints `found`, `fix` and `why`. Exit code 0 = clean, 1 = violations, 2 = usage.

## Examined: three worked examples

Each sample ships with the linter's real output, not a hand-written transcript:
`samples/<name>/brief.md` and `samples/<name>/output.txt`.

### 1. `samples/pass-clean` — passes cleanly

A translation brief: 252 words, three deliverables with sizes, four checklist boxes, reward
and deadline named, licence stated.

```
$ node brief-linter.mjs samples/pass-clean/brief.md
brief-linter  samples/pass-clean/brief.md
252 words · 15 rules · 0 error(s) · 0 warning(s)

No rule broken. This brief names its deliverables, its bar and its payout.
$ echo $?
0
```

### 2. `samples/fail-four` — four rules

A launch brief that says "revolutionary", "game-changing" and "guaranteed", names no sizes,
has no checklist and runs 94 words.

```
$ node brief-linter.mjs samples/fail-four/brief.md
94 words · 15 rules · 4 error(s) · 0 warning(s)
ERROR  TMB001 brief-is-not-a-stub
ERROR  TMB002 deliverables-named-with-size
ERROR  TMB003 acceptance-checklist-present
ERROR  TMB007 no-banned-hype-words
```

### 3. `samples/fail-subtle` — one subtle rule

The clean brief plus a single unsourced reach figure: *"Our last pack reached 12,000 people"*.
Nothing else changes, so the output is one error and nothing else.

```
$ node brief-linter.mjs samples/fail-subtle/brief.md
259 words · 15 rules · 1 error(s) · 0 warning(s)
ERROR  TMB008 no-invented-numbers
        found: unsourced: 12,000 people (line 17)
```

A control in `samples/control-sourced/` adds a public URL to that same line and passes, so the
rule fires on the missing source rather than on numbers in general.

## Why these rules

`real/` holds three briefs copied verbatim from the public Taskmarket board on 2026-11-28, with
the linter's output. The 3-word brief *"fetch a map"* trips seven errors — it carried 58
submissions and zero awards. That is the failure this tool is for: a brief nobody can be
accepted against wastes every worker who enters.

```bash
node brief-linter.mjs real/board-fetch-a-map.md
```

## Rules as data

`rules.json` is the only place behaviour is defined: id, severity, check name, params, fix and
reason. Add a rule without touching the script. The reasons are written for a requester, so a
warning explains itself instead of just refusing.

## Licence

MIT. The brand-kit fact-sheet claims it references are Taskmarket's own.
