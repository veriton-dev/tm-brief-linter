#!/usr/bin/env node
// brief-linter.mjs — tell a requester why their brief will collect bad entries.
// Node 20+. No dependencies. Reads a Markdown brief from a path and prints every
// rule it breaks, with a one-line fix and the reason the rule exists.
//
//   node brief-linter.mjs draft.md
//   node brief-linter.mjs draft.md --json
//
// Exit codes: 0 clean, 1 rule violations, 2 usage error.
// Rules live in rules.json beside this file; each one is traceable to the
// Taskmarket brand kit fact sheet or to a failure visible on the public board.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const RULES = JSON.parse(readFileSync(resolve(HERE, "rules.json"), "utf8")).rules;

const ACRONYMS = new Set([
  "TAP", "USDC", "OUSD", "SVG", "PNG", "JPEG", "CSV", "JSON", "API", "CLI",
  "MCP", "README", "URL", "MIT", "PDF", "PNG", "HTML", "CSS", "ABX", "AI",
]);

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const path = args.find((a) => !a.startsWith("--"));

if (!path) {
  console.error("usage: node brief-linter.mjs <brief.md> [--json]");
  process.exit(2);
}

let raw;
try {
  raw = readFileSync(resolve(process.cwd(), path), "utf8");
} catch (err) {
  console.error(`cannot read ${path}: ${err.message}`);
  process.exit(2);
}

const text = raw.replace(/\r\n/g, "\n");
const lines = text.split("\n");
const lower = text.toLowerCase();
const words = text.replace(/[#*`>|_-]/g, " ").split(/\s+/).filter(Boolean);

/** Headings with the line index that follows them. */
const headings = lines
  .map((l, i) => ({ i, level: (l.match(/^#{1,6}\s+/) || [""])[0].length, text: l.replace(/^#{1,6}\s+/, "").trim() }))
  .filter((h) => h.level > 0);

function sectionBody(re) {
  const h = headings.find((x) => re.test(x.text));
  if (!h) return null;
  const next = headings.find((x) => x.i > h.i && x.level <= h.level);
  const end = next ? next.i : lines.length;
  return lines.slice(h.i + 1, end).join("\n");
}

function bulletLines(block) {
  return block
    .split("\n")
    .filter((l) => /^\s*([-*+]|\d+[.)]|-\s?\[[ xX]\])\s+\S/.test(l));
}

const SIZE_RE = /\b\d+\s*(?:x\s*\d+)?\s*(?:px|kb|mb|mm|cm|dpi|lines?|words?|characters?|seconds?|slides?|columns?)\b|\b\d+\s*[x×]\s*\d+\b|\bat most \d+\b|\bunder \d+\b/i;

const checks = {
  minWords(p) {
    if (words.length >= p.words) return null;
    return `the brief is ${words.length} words; the bar is ${p.words}`;
  },

  deliverableLines(p) {
    const block = sectionBody(/deliverable/i);
    const candidates = block ? bulletLines(block) : bulletLines(text);
    const named = candidates.filter((l) => SIZE_RE.test(l));
    if (named.length >= p.minNamed) return null;
    if (!candidates.length) return "no deliverable list found";
    return `${candidates.length} deliverable line(s), ${named.length} with a stated size`;
  },

  checklistItems(p) {
    // only items under an explicit acceptance / criteria / checklist heading count
    const block = sectionBody(/accept|criteria|checklist|hard rules|qualif|requirements/i);
    if (!block) return "no acceptance-checklist section at all";
    const boxed = (block.match(/^\s*-\s?\[[ xX]\]\s+\S/gm) || []).length;
    const bullets = bulletLines(block).length;
    const n = Math.max(boxed, bullets);
    if (n >= p.min && n <= p.max) return null;
    return `${n} checklist item(s); the bar is ${p.min} to ${p.max} yes/no lines`;
  },

  mentionsAny(p) {
    const hit = p.terms.some((t) => lower.includes(t.toLowerCase()));
    if (hit) return null;
    return `none of: ${p.terms.slice(0, 5).join(", ")}…`;
  },

  regexAny(p) {
    const hit = p.patterns.some((rx) => new RegExp(rx, "i").test(text));
    if (hit) return null;
    return "no matching statement found";
  },

  // for rules the brief must NOT trip
  regexNone(p) {
    const found = p.patterns.filter((rx) => new RegExp(rx, "i").test(text));
    if (!found.length) return null;
    const m = text.match(new RegExp(found[0], "i"));
    return `matched "${m ? m[0].trim() : found[0]}"`;
  },

  bannedPhrases(p) {
    // A brief may legitimately *quote* a banned word while forbidding it ("no income,
    // profit or investment framing"), so a match is ignored when the same sentence
    // carries a negation within a short window before it.
    const NEG = /(\bno\b|\bnot\b|never|banned|forbidden|avoid|do not|don't|prohibit|exclude)/i;
    const found = new Set();
    for (const phrase of p.phrases) {
      const rx = new RegExp(`(^|[^a-z0-9])(${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})($|[^a-z0-9])`, "gi");
      let m;
      while ((m = rx.exec(text)) !== null) {
        const at = m.index + m[1].length;
        const startOfSentence = Math.max(
          text.lastIndexOf(". ", at),
          text.lastIndexOf("\n", at),
          text.lastIndexOf("; ", at),
        );
        const before = text.slice(startOfSentence + 1, at);
        if (NEG.test(before)) continue; // quoted as something to avoid
        found.add(phrase);
      }
    }
    return found.size ? `banned: ${[...found].join(", ")}` : null;
  },

  unsourcedClaims(p) {
    const hits = [];
    const units = [...(p.units || []), ...(p.largeCountUnits || [])];
    lines.forEach((line, i) => {
      // a line carrying its own public source is checkable, so leave it alone
      if (/https?:\/\/|\bsource\s*:|according to/i.test(line)) return;
      const clean = line.replace(SIZE_RE, " ");
      for (const unit of units) {
        const rx = new RegExp(`(\\d[\\d,.]*)\\s*${unit.replace("%", "\\s*%")}`, "i");
        const m = clean.match(rx);
        if (!m) continue;
        const n = Number(m[1].replace(/,/g, ""));
        const isBigCount = (p.largeCountUnits || []).includes(unit);
        if (isBigCount && n <= (p.largeThreshold ?? 100)) continue;
        hits.push(`${m[0].trim()} (line ${i + 1})`);
      }
    });
    return hits.length ? `unsourced: ${hits.slice(0, 3).join("; ")}` : null;
  },

  shouting(p) {
    const caps = words.filter((w) => w.length >= 3 && w === w.toUpperCase() && /[A-Z]/.test(w) && !ACRONYMS.has(w.replace(/[^A-Z]/g, "")));
    const bangs = (text.match(/!/g) || []).length;
    const bad = [];
    if (caps.length > p.maxCapsWords) bad.push(`${caps.length} all-caps words`);
    if (bangs > p.maxExclamations) bad.push(`${bangs} exclamation marks`);
    return bad.length ? bad.join(", ") : null;
  },

  eligibilityPair(p) {
    const gate = p.gateTerms.some((t) => lower.includes(t.toLowerCase()));
    if (!gate) return null;
    const stated = p.statementTerms.some((t) => lower.includes(t.toLowerCase()));
    return stated ? null : "a gate is named but the eligible audience is never stated";
  },
};

const problems = [];
for (const rule of RULES) {
  const fn = checks[rule.check];
  if (!fn) throw new Error(`rules.json names unknown check "${rule.check}" (${rule.id})`);
  let detail = null;
  try {
    detail = fn(rule.params || {});
  } catch (err) {
    detail = `check failed: ${err.message}`;
  }
  if (detail) problems.push({ rule, detail });
}

const errors = problems.filter((p) => p.rule.severity === "error");
const warnings = problems.filter((p) => p.rule.severity !== "error");

if (asJson) {
  console.log(JSON.stringify({
    file: path,
    words: words.length,
    rulesChecked: RULES.length,
    errors: errors.map((p) => ({ id: p.rule.id, name: p.rule.name, detail: p.detail, fix: p.rule.fix, reason: p.rule.reason })),
    warnings: warnings.map((p) => ({ id: p.rule.id, name: p.rule.name, detail: p.detail, fix: p.rule.fix, reason: p.rule.reason })),
  }, null, 2));
} else {
  console.log(`brief-linter  ${path}`);
  console.log(`${words.length} words · ${RULES.length} rules · ${errors.length} error(s) · ${warnings.length} warning(s)\n`);
  if (!problems.length) {
    console.log("No rule broken. This brief names its deliverables, its bar and its payout.");
  }
  for (const { rule, detail } of problems) {
    console.log(`${rule.severity === "error" ? "ERROR  " : "warn   "}${rule.id} ${rule.name}`);
    console.log(`        found: ${detail}`);
    console.log(`        fix:   ${rule.fix}`);
    console.log(`        why:   ${rule.reason}\n`);
  }
  if (errors.length) console.log("Fix the errors before posting; warnings are judgement calls.");
}

process.exit(errors.length ? 1 : 0);
