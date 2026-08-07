// PROTOTYPE — see README.md. Pure module, no I/O.

export type CandidateKind =
  | 'marker' // a bracketed label — the mappable case
  | 'checkbox' // empty bracket, unicode box, or pre-ticked X — never a placeholder
  | 'conditional' // [If available] — marks optional content, not a value
  | 'underscore' // a blank rule the specialist writes on
  | 'mask'; // bare XXXX / #### with no marker syntax

export interface Candidate {
  kind: CandidateKind;
  /** Verbatim source text, e.g. "[Name of Creditor]". */
  raw: string;
  /** Inner label, normalised for dictionary lookup. */
  label: string;
  /** 0-based paragraph index. */
  para: number;
  /** Character offset within the paragraph's concatenated text. */
  start: number;
  end: number;
  /** For underscore runs: the text immediately preceding on the same line. */
  precedingLabel?: string;
}

/**
 * Normalise a marker label for dictionary lookup: case-fold, collapse whitespace,
 * strip surrounding punctuation. Deliberately conservative — this is not fuzzy
 * matching. #17 established fuzzy matching does not help, because the variants are
 * synonyms ("Your Name" vs "Consumer Full Legal Name"), not typos.
 */
export function normaliseLabel(raw: string): string {
  return raw
    .replace(/^\[|\]$/g, '')
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-:.,]+|[\s\-:.,]+$/g, '')
    .trim();
}

const CONDITIONAL = /^(if\b|e\.?g\.?\b|optional\b|as applicable)/i;
/** A slash-separated list of alternatives is a pick-one, i.e. a checkbox in disguise. */
const PICK_ONE = /^[a-z0-9 .,'-]+(\s*\/\s*[a-z0-9 .,'-]+){1,}$/i;
const NOT_A_VALUE = /^(notary seal|consumer signature|signature|seal)$/i;

/**
 * Detect placeholder candidates in one letter.
 *
 * `paragraphs` MUST be paragraph-level concatenated text. Measured on the corpus:
 * regexing per-run instead loses 11 markers (10 in letter 03, 1 in 02) because Word
 * splits a marker across `w:r` boundaries at formatting and spellcheck seams.
 */
export function detect(paragraphs: string[]): Candidate[] {
  const out: Candidate[] = [];

  paragraphs.forEach((text, para) => {
    // --- bracketed markers, including empty ones -----------------------------
    for (const m of text.matchAll(/\[([^\]\n]{0,80})\]/g)) {
      const raw = m[0];
      const inner = m[1];
      const label = normaliseLabel(raw);
      const at = { para, start: m.index!, end: m.index! + raw.length };

      // #17's hard rule: an empty-or-whitespace bracket is a checkbox, never a
      // placeholder. 21 of letter 03's 54 bracket hits are these.
      if (inner.trim() === '') {
        out.push({ kind: 'checkbox', raw, label: '', ...at });
      } else if (CONDITIONAL.test(label) || NOT_A_VALUE.test(label)) {
        out.push({ kind: 'conditional', raw, label, ...at });
      } else if (PICK_ONE.test(label)) {
        out.push({ kind: 'checkbox', raw, label, ...at });
      } else {
        out.push({ kind: 'marker', raw, label, ...at });
      }
    }

    // --- unicode checkboxes --------------------------------------------------
    for (const m of text.matchAll(/[☐☑☒]/g)) {
      out.push({
        kind: 'checkbox',
        raw: m[0],
        label: '',
        para,
        start: m.index!,
        end: m.index! + 1,
      });
    }

    // --- pre-ticked typed X at line start ------------------------------------
    // Letter 02 has four of these. Only distinguishable by position: a lone X
    // followed by whitespace then prose, at the very start of a paragraph.
    const tick = text.match(/^\s*[Xx](?=\s{1,4}\S)/);
    if (tick) {
      out.push({
        kind: 'checkbox',
        raw: tick[0].trim(),
        label: '',
        para,
        start: 0,
        end: tick[0].length,
      });
    }

    // --- underscore runs -----------------------------------------------------
    // The blank-spacing problem: the run itself is the placeholder, and replacing
    // only the visible underscores wrecks line spacing. `start`/`end` here cover the
    // whole run so a replacement swaps the run out entire.
    for (const m of text.matchAll(/_{3,}/g)) {
      const before = text.slice(0, m.index!);
      // The label is usually immediately to the left: "Signature: ______".
      const lab = before.match(/([A-Za-z][A-Za-z0-9 ()/'.,-]{1,40}?)\s*:?\s*$/);
      out.push({
        kind: 'underscore',
        raw: m[0],
        label: lab ? normaliseLabel(lab[1]) : '',
        para,
        start: m.index!,
        end: m.index! + m[0].length,
        precedingLabel: lab ? lab[1].trim() : undefined,
      });
    }

    // --- bare masks ----------------------------------------------------------
    // No marker syntax at all: "SSN (LAST 4): XXXX". Indistinguishable from a
    // redaction mask in prose by regex alone.
    for (const m of text.matchAll(/(?<![A-Za-z0-9[])[X#]{3,}(?![A-Za-z0-9\]])/g)) {
      out.push({
        kind: 'mask',
        raw: m[0],
        label: '',
        para,
        start: m.index!,
        end: m.index! + m[0].length,
      });
    }
  });

  return out;
}
