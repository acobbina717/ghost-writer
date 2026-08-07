// PROTOTYPE — see README.md. The throwaway shell: extraction + scorecard.
//   npx tsx src/lib/prototype-placeholder-detection/measure.ts

import { execFileSync } from 'node:child_process';
import { detect, normaliseLabel, type Candidate } from './detector';
import {
  lookup,
  seedDictionary,
  extend,
  classifyAddress,
  type Dictionary,
  type Field,
} from './dictionary';
import { GROUND_TRUTH, WHY_NULL, COMPOSITE_HALVES, type Letter } from './groundTruth';

const B = '\x1b[1m';
const D = '\x1b[2m';
const R = '\x1b[0m';

const FILES: Record<Letter, string> = {
  '01': 'fixtures/letters/01-reinvestigation-demand.docx',
  '02': 'fixtures/letters/02-reinsertion-dispute.docx',
  '03': 'fixtures/letters/03-metro2-input-sheet.docx',
  '04': 'fixtures/letters/04-identity-theft-block.docx',
  '05': 'fixtures/letters/05-acdv-field-demand.docx',
};

// --- extraction --------------------------------------------------------------
// Paragraph-level concatenation of w:t. This is the load-bearing bit: see detector.ts.
function paragraphs(path: string): string[] {
  const xml = execFileSync('unzip', ['-p', path, 'word/document.xml'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const unescape = (s: string) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
    .map((m) =>
      [...m[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((t) => unescape(t[1])).join(''),
    )
    .filter((t) => t.trim() !== '');
}

/** Same, but regexing each run separately — the naive implementation, for comparison. */
function runsOnly(path: string): string[] {
  const xml = execFileSync('unzip', ['-p', path, 'word/document.xml'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return [...xml.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map((t) => t[1]);
}

// --- mapping -----------------------------------------------------------------
/** A candidate's proposed tag: only `marker` kinds can map; everything else is null. */
function propose(dict: Dictionary, c: Candidate): Field | null {
  if (c.kind !== 'marker') return null;
  return lookup(dict, c.label);
}

/** Learn the other letters' confirmed mappings — what the admin has already reviewed. */
function learnedFrom(letters: Letter[]): [string, Field][] {
  const out: [string, Field][] = [];
  for (const l of letters) {
    for (const [label, field] of Object.entries(GROUND_TRUTH[l])) {
      if (field) out.push([label, field]);
    }
  }
  return out;
}

interface Score {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  wrongTag: string[];
  missed: string[];
  falsePos: string[];
}

function score(
  cands: Candidate[],
  letter: Letter,
  dict: Dictionary,
  useSiblingRule = true,
): Score {
  const gt = GROUND_TRUTH[letter];
  const s: Score = { tp: 0, fp: 0, fn: 0, tn: 0, wrongTag: [], missed: [], falsePos: [] };

  const markers = cands.filter((c) => c.kind === 'marker');
  const resolved = cands.map((c) => {
    if (c.kind !== 'marker') return null;
    if (useSiblingRule) {
      const structural = classifyAddress(c.label, c.para, markers);
      if (structural) return structural;
    }
    return propose(dict, c);
  });

  cands.forEach((c, i) => {
    // Only bracketed things are in ground truth; underscores/masks scored separately.
    if (c.kind === 'underscore' || c.kind === 'mask') return;
    if (c.kind === 'checkbox' && c.label === '') return; // empty bracket / ☐ / X

    const truth = c.label in gt ? gt[c.label] : null;
    const proposed = resolved[i];

    if (proposed && truth && proposed === truth) s.tp++;
    else if (proposed && truth && proposed !== truth) {
      s.fp++;
      s.wrongTag.push(`${c.raw} → ${proposed} (should be ${truth})`);
    } else if (proposed && !truth) {
      s.fp++;
      s.falsePos.push(`${c.raw} → ${proposed} (is not a field: ${WHY_NULL[c.label] ?? '?'})`);
    } else if (!proposed && truth) {
      s.fn++;
      s.missed.push(`${c.raw} (should be ${truth})`);
    } else s.tn++;
  });
  return s;
}

function pct(n: number, d: number) {
  return d === 0 ? '  n/a' : `${((100 * n) / d).toFixed(1).padStart(5)}%`;
}

function line(s: Score, name: string) {
  const prec = s.tp + s.fp;
  const rec = s.tp + s.fn;
  return `  ${name.padEnd(22)} P ${pct(s.tp, prec)} ${D}(${s.tp}/${prec})${R}   R ${pct(
    s.tp,
    rec,
  )} ${D}(${s.tp}/${rec})${R}   ${D}tn ${s.tn}${R}`;
}

// --- run ---------------------------------------------------------------------
const LETTERS = Object.keys(FILES) as Letter[];
const parsed = Object.fromEntries(LETTERS.map((l) => [l, paragraphs(FILES[l])])) as Record<
  Letter,
  string[]
>;
const cands = Object.fromEntries(LETTERS.map((l) => [l, detect(parsed[l])])) as Record<
  Letter,
  Candidate[]
>;

console.log(`\n${B}=== STAGE 0: extraction ===${R}`);
console.log(`${D}Does the marker survive being read at all?${R}\n`);
let splitTotal = 0;
for (const l of LETTERS) {
  const p = parsed[l].join('\n').match(/\[[^\]\n]{0,80}\]/g)?.length ?? 0;
  const r = runsOnly(FILES[l]).join('\n').match(/\[[^\]\n]{0,80}\]/g)?.length ?? 0;
  splitTotal += p - r;
  const flag = p - r > 0 ? `${B}  ← ${p - r} lost by run-level regex${R}` : '';
  console.log(`  letter ${l}   paragraph-level ${String(p).padStart(3)}   run-level ${String(r).padStart(3)}${flag}`);
}
console.log(`\n  ${B}${splitTotal} markers total are split across w:r runs.${R}`);
console.log(`  ${D}Detection must run on concatenated paragraph text, not per run.${R}`);

console.log(`\n${B}=== STAGE 1: detection (is it a placeholder at all?) ===${R}\n`);
const kinds = ['marker', 'checkbox', 'conditional', 'underscore', 'mask'] as const;
console.log(`  ${'letter'.padEnd(8)}${kinds.map((k) => k.padStart(11)).join('')}`);
for (const l of LETTERS) {
  const row = kinds.map((k) => String(cands[l].filter((c) => c.kind === k).length).padStart(11));
  console.log(`  ${l.padEnd(8)}${row.join('')}`);
}
const allCands = LETTERS.flatMap((l) => cands[l]);
console.log(
  `\n  ${B}Checkbox/conditional guard:${R} ${
    allCands.filter((c) => c.kind === 'checkbox' || c.kind === 'conditional').length
  } fragments held back from mapping.`,
);
console.log(
  `  ${D}Of those, ${allCands.filter((c) => c.kind === 'checkbox' && c.label === '').length} are empty brackets / ☐ / typed X — the #17 collision, contained.${R}`,
);

console.log(`\n${B}=== STAGE 2: mapping, LEAVE-ONE-LETTER-OUT ===${R}`);
console.log(`${D}Dictionary never sees the letter it is scored on. This is the real number.${R}\n`);

const totals = {
  seed: { tp: 0, fp: 0, fn: 0, tn: 0 },
  full: { tp: 0, fp: 0, fn: 0, tn: 0 },
  noSibling: { tp: 0, fp: 0, fn: 0, tn: 0 },
};
const siblingDamage: string[] = [];
const allMissed: string[] = [];
const allWrong: string[] = [];

for (const l of LETTERS) {
  const others = LETTERS.filter((x) => x !== l);
  const seed = seedDictionary();
  const full = extend(seed, learnedFrom(others));

  const sSeed = score(cands[l], l, seed);
  const sFull = score(cands[l], l, full);
  const sNoSib = score(cands[l], l, full, false);
  for (const k of ['tp', 'fp', 'fn', 'tn'] as const) {
    totals.seed[k] += sSeed[k];
    totals.full[k] += sFull[k];
    totals.noSibling[k] += sNoSib[k];
  }
  siblingDamage.push(...sNoSib.wrongTag.map((m) => `${l}: ${m}`));
  allMissed.push(...sFull.missed.map((m) => `${l}: ${m}`));
  allWrong.push(...sFull.wrongTag.map((m) => `${l}: ${m}`), ...sFull.falsePos.map((m) => `${l}: ${m}`));

  console.log(`  ${B}held out: letter ${l}${R}`);
  console.log(line(sSeed, 'seed dictionary only'));
  console.log(line(sFull, 'seed + 4 letters'));
}

for (const [name, t] of [
  ['SEED ONLY (cold start)', totals.seed],
  ['SEED + 4 LETTERS', totals.full],
] as const) {
  console.log(
    `\n  ${B}${name.padEnd(24)}${R} precision ${pct(t.tp, t.tp + t.fp)} ${D}(${t.tp}/${
      t.tp + t.fp
    })${R}   recall ${pct(t.tp, t.tp + t.fn)} ${D}(${t.tp}/${t.tp + t.fn})${R}`,
  );
}

console.log(
  `\n  ${B}${'SEED + 4, structural OFF'.padEnd(24)}${R} precision ${pct(
    totals.noSibling.tp,
    totals.noSibling.tp + totals.noSibling.fp,
  )} ${D}(what splitting client_address costs without structural resolution)${R}`,
);
if (siblingDamage.length) {
  console.log(`  ${D}  mis-mapped without it:${R}`);
  siblingDamage.forEach((m) => console.log(`      ${m}`));
}

console.log(`\n${B}  False positives — the ones that silently corrupt a letter:${R}`);
if (allWrong.length === 0) console.log(`  ${D}  none${R}`);
allWrong.forEach((m) => console.log(`    ${m}`));

console.log(`\n${B}  Missed — left for the review pass (cheap):${R}`);
allMissed.forEach((m) => console.log(`  ${D}  ${m}${R}`));

console.log(`\n${B}=== STAGE 3: the cases no dictionary fixes ===${R}\n`);

const composites = allCands.filter((c) => COMPOSITE_HALVES.has(c.label));
console.log(`  ${B}Composite address split:${R} ${composites.length} markers across the corpus are`);
console.log(`  ${D}one HALF of client_address. Mapping both halves renders the address twice.${R}`);

const und = allCands.filter((c) => c.kind === 'underscore');
const labelled = und.filter((c) => c.precedingLabel);
console.log(`\n  ${B}Underscore runs:${R} ${und.length} total, ${labelled.length} have text to their left`);
console.log(`  ${D}Distinct preceding labels:${R}`);
const byLabel = new Map<string, number>();
for (const c of labelled) byLabel.set(c.label, (byLabel.get(c.label) ?? 0) + 1);
[...byLabel.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 12)
  .forEach(([k, v]) => {
    const hit = lookup(extend(seedDictionary(), learnedFrom(LETTERS)), k);
    console.log(`    ${String(v).padStart(2)}× ${JSON.stringify(k).padEnd(34)} ${hit ? `→ ${hit}` : `${D}→ no tag${R}`}`);
  });

const masks = allCands.filter((c) => c.kind === 'mask');
console.log(`\n  ${B}Bare masks (no marker syntax):${R} ${masks.length} — XXXX / #### runs.`);
console.log(`  ${D}Indistinguishable by regex from a redaction mask in prose.${R}`);

console.log(
  `\n${B}  Null reasons across the corpus${R} ${D}(markers with no tag in the closed set)${R}`,
);
const why = new Map<string, number>();
for (const l of LETTERS)
  for (const [label, f] of Object.entries(GROUND_TRUTH[l]))
    if (!f) why.set(WHY_NULL[label] ?? '?', (why.get(WHY_NULL[label] ?? '?') ?? 0) + 1);
[...why.entries()].forEach(([k, v]) => console.log(`    ${String(v).padStart(2)} ${k}`));
console.log();
