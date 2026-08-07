/**
 * PROTOTYPE ONLY (#25) — synthetic import result. Never merge to main.
 *
 * IMPORTANT: every line of prose below is WRITTEN BY HAND for this prototype.
 * No text is copied from the private letter corpus. The *shape* mirrors what
 * #24 measured (marker density, the three no-tag reasons, a contiguous notary
 * underscore block, a 21-checkbox list, a dispute-item table), but the words
 * are invented. Keep it that way — this file is committed to a public repo.
 *
 * Proportions this fixture preserves from #24's corpus measurement:
 *   - ~61% of markers have a tag in the closed set and map cleanly
 *   - ~39% have none, for three different reasons (not-a-value / no-such-tag /
 *     ambiguous), which want three different product responses
 *   - markers held back from mapping entirely (checkbox, conditional, underscore)
 *   - address markers resolved structurally, not by dictionary lookup
 */

export type DetectionStatus =
  /** Mapped to a tag in the closed set. Admin confirms, does nothing. */
  | 'mapped'
  /** A real field, but there is no tag for it. Admin must decide. */
  | 'needs-tag'
  /** Carries no field identity at all. Admin most likely ignores. */
  | 'ambiguous'
  /** Deliberately not mapped — checkbox, conditional, underscore run. Left as-is. */
  | 'held';

export type DetectionKind =
  | 'marker'
  | 'checkbox'
  | 'conditional'
  | 'underscore'
  | 'signature-line';

export interface Detection {
  id: string;
  /** Verbatim source text as it appears in the document. */
  raw: string;
  kind: DetectionKind;
  status: DetectionStatus;
  /** Tag in the closed set, when status is 'mapped'. */
  tag?: string;
  /** Why this detection is where it is — shown in the review UI. */
  reason: string;
  /** Index into DOCUMENT. */
  block: number;
}

export type FidelitySeverity = 'green' | 'amber';

export interface FidelityIssue {
  id: string;
  severity: FidelitySeverity;
  title: string;
  detail: string;
  /** The one-click repair offered, if any. */
  fix?: string;
  /** Index into DOCUMENT, or null for a document-wide note. */
  block: number | null;
}

export interface DocBlock {
  id: string;
  type: 'p' | 'h' | 'table' | 'checklist' | 'spacer';
  /** Marker raws appear inline in `text`; the renderer splits on them. */
  text?: string;
  /** For type 'table'. */
  rows?: string[][];
  /** For type 'checklist'. */
  items?: string[];
}

/** The closed tag set, from hydrateTemplate.ts:180-195 and :109-116, plus #24's address split. */
export const CLOSED_TAG_SET = [
  'client_name',
  'first_name',
  'last_name',
  'client_street',
  'client_city_state_zip',
  'client_address',
  'client_ssn',
  'client_dob',
  'client_email',
  'client_phone',
  'current_date',
  'creditor_list',
  'item_number',
  'item_creditor_name',
  'item_account_number',
  'item_inquiry_date',
  'item_date_opened',
  'item_balance',
  'item_months_late',
  'item_month_late',
] as const;

// ---------------------------------------------------------------------------
// The imported document — synthetic prose, corpus-like structure
// ---------------------------------------------------------------------------

export const DOCUMENT: DocBlock[] = [
  { id: 'b0', type: 'p', text: '[Your Name]' },
  { id: 'b1', type: 'p', text: '[Your Address]' },
  { id: 'b2', type: 'p', text: '[City, State ZIP]' },
  { id: 'b3', type: 'p', text: '[Date]' },
  { id: 'b4', type: 'spacer' },
  { id: 'b5', type: 'p', text: '[Credit Bureau Name]' },
  { id: 'b6', type: 'p', text: '[Bureau Mailing Address]' },
  { id: 'b7', type: 'spacer' },
  {
    id: 'b8',
    type: 'p',
    text: 'RE: Formal dispute of inaccurate information — SSN ending [XXXX], date of birth [MM/DD/YYYY]',
  },
  {
    id: 'b9',
    type: 'p',
    text: 'To whom it may concern,',
  },
  {
    id: 'b10',
    type: 'p',
    text: 'I am writing to dispute information appearing on the credit file you maintain in my name. I have reviewed the report dated [Report Date] and identified entries that are not accurate and that I did not authorise. Under the Fair Credit Reporting Act you are required to investigate each item below and to remove anything you cannot verify.',
  },
  {
    id: 'b11',
    type: 'p',
    text: 'The accounts I am disputing are listed here. Please treat each one as a separate request.',
  },
  {
    id: 'b12',
    type: 'table',
    rows: [
      ['Creditor', 'Account number', 'Date opened', 'Reason'],
      ['[Name of Creditor]', '[Account #]', '[Date Opened]', 'Not mine'],
      ['[Name of Creditor]', '[Account #]', '[Date Opened]', 'Never late'],
    ],
  },
  {
    id: 'b13',
    type: 'p',
    text: 'Please also confirm whether this item was reinserted after a prior deletion on [DATE OF REINSERTION], and provide the confirmation number for my report to the FTC, which is [FTC REPORT CONFIRMATION NUMBER] [If available].',
  },
  {
    id: 'b14',
    type: 'p',
    text: 'I am enclosing copies of the following documents in support of this dispute. Please tick everything you receive so the file reflects it:',
  },
  {
    id: 'b15',
    type: 'checklist',
    items: [
      'Government-issued photo identification',
      'Proof of current residence',
      'Social security card',
      'Prior correspondence with the furnisher',
    ],
  },
  {
    id: 'b16',
    type: 'p',
    text: 'Send your written findings to me at the address above, or by email at [Email Address] if that is faster. You may reach me on [Phone Number] during business hours [If applicable].',
  },
  {
    id: 'b17',
    type: 'p',
    text: 'Please direct this dispute to [TRANSUNION / EXPERIAN / EQUIFAX].',
  },
  { id: 'b18', type: 'spacer' },
  { id: 'b19', type: 'p', text: 'Sincerely,' },
  { id: 'b20', type: 'p', text: '_______________________________' },
  { id: 'b21', type: 'p', text: '[CONSUMER SIGNATURE]' },
  { id: 'b22', type: 'spacer' },
  { id: 'b23', type: 'p', text: 'State of ______________' },
  { id: 'b24', type: 'p', text: 'County of ______________' },
  {
    id: 'b25',
    type: 'p',
    text: 'Sworn to and subscribed before me this ______ day of ______________, 20____.',
  },
  { id: 'b26', type: 'p', text: '______________________________  [Notary Seal]' },
];

// ---------------------------------------------------------------------------
// What the importer detected
// ---------------------------------------------------------------------------

export const DETECTIONS: Detection[] = [
  { id: 'd0', raw: '[Your Name]', kind: 'marker', status: 'mapped', tag: 'client_name', reason: 'Dictionary match — seen in 3 of 5 reviewed letters.', block: 0 },
  { id: 'd1', raw: '[Your Address]', kind: 'marker', status: 'mapped', tag: 'client_street', reason: 'Resolved structurally: a city/state/ZIP marker follows within 3 paragraphs, so this is the street half. Not a dictionary lookup — the same label means the whole address elsewhere.', block: 1 },
  { id: 'd2', raw: '[City, State ZIP]', kind: 'marker', status: 'mapped', tag: 'client_city_state_zip', reason: 'Resolved structurally as the second half of a split address.', block: 2 },
  { id: 'd3', raw: '[Date]', kind: 'marker', status: 'mapped', tag: 'current_date', reason: 'Dictionary match.', block: 3 },
  { id: 'd4', raw: '[Credit Bureau Name]', kind: 'marker', status: 'needs-tag', reason: 'A real field, but the closed tag set has no tag for the bureau. The CRA is chosen at generation, not stored on the letter.', block: 5 },
  { id: 'd5', raw: '[Bureau Mailing Address]', kind: 'marker', status: 'needs-tag', reason: 'A real field with no tag in the closed set.', block: 6 },
  { id: 'd6', raw: '[XXXX]', kind: 'marker', status: 'mapped', tag: 'client_ssn', reason: 'Dictionary match on the bracketed form. Bare XXXX with no brackets is deliberately never detected.', block: 8 },
  { id: 'd7', raw: '[MM/DD/YYYY]', kind: 'marker', status: 'ambiguous', reason: 'A format hint, not a field name. Could be any date in the letter.', block: 8 },
  { id: 'd8', raw: '[Report Date]', kind: 'marker', status: 'needs-tag', reason: 'A real field with no tag in the closed set.', block: 10 },
  { id: 'd9', raw: '[Name of Creditor]', kind: 'marker', status: 'mapped', tag: 'item_creditor_name', reason: 'Inside the dispute-item table — resolves per item.', block: 12 },
  { id: 'd10', raw: '[Account #]', kind: 'marker', status: 'mapped', tag: 'item_account_number', reason: 'Inside the dispute-item table — resolves per item.', block: 12 },
  { id: 'd11', raw: '[Date Opened]', kind: 'marker', status: 'mapped', tag: 'item_date_opened', reason: 'Inside the dispute-item table — resolves per item.', block: 12 },
  { id: 'd12', raw: '[DATE OF REINSERTION]', kind: 'marker', status: 'needs-tag', reason: 'A real field with no tag in the closed set.', block: 13 },
  { id: 'd13', raw: '[FTC REPORT CONFIRMATION NUMBER]', kind: 'marker', status: 'needs-tag', reason: 'A real field with no tag in the closed set.', block: 13 },
  { id: 'd14', raw: '[If available]', kind: 'conditional', status: 'held', reason: 'Not a value — marks the preceding content as optional. Held back from mapping.', block: 13 },
  { id: 'd15', raw: '[Email Address]', kind: 'marker', status: 'mapped', tag: 'client_email', reason: 'Excluded from the structural address pass, which would otherwise hijack it on \\baddress\\b.', block: 16 },
  { id: 'd16', raw: '[Phone Number]', kind: 'marker', status: 'mapped', tag: 'client_phone', reason: 'Dictionary match.', block: 16 },
  { id: 'd17', raw: '[If applicable]', kind: 'conditional', status: 'held', reason: 'Not a value — marks optional content. Held back from mapping.', block: 16 },
  { id: 'd18', raw: '[TRANSUNION / EXPERIAN / EQUIFAX]', kind: 'checkbox', status: 'held', reason: 'Slash-separated alternatives — a pick-one, i.e. a checkbox in disguise. Never mapped to a tag.', block: 17 },
  { id: 'd19', raw: '_______________________________', kind: 'signature-line', status: 'held', reason: 'Exactly 31 underscores — the signature-line geometry. Left untouched on import.', block: 20 },
  { id: 'd20', raw: '[CONSUMER SIGNATURE]', kind: 'marker', status: 'held', reason: 'Not a value — labels the signature line above it.', block: 21 },
  { id: 'd21', raw: '______________', kind: 'underscore', status: 'held', reason: 'Notary block, run 1 of 6 — contiguous. Wants one toggle over the span, not six blanks.', block: 23 },
  { id: 'd22', raw: '______________', kind: 'underscore', status: 'held', reason: 'Notary block, run 2 of 6 — contiguous.', block: 24 },
  { id: 'd23', raw: '______', kind: 'underscore', status: 'held', reason: 'Notary block, run 3 of 6 — contiguous.', block: 25 },
  { id: 'd24', raw: '______________', kind: 'underscore', status: 'held', reason: 'Notary block, run 4 of 6 — contiguous.', block: 25 },
  { id: 'd25', raw: '____', kind: 'underscore', status: 'held', reason: 'Notary block, run 5 of 6 — contiguous.', block: 25 },
  { id: 'd26', raw: '______________________________', kind: 'underscore', status: 'held', reason: 'Notary block, run 6 of 6 — contiguous.', block: 26 },
  { id: 'd27', raw: '[Notary Seal]', kind: 'marker', status: 'held', reason: 'Not a value — marks where a physical seal goes.', block: 26 },
];

/** Checkbox list detections carry no marker text of their own — they are the list items. */
export const CHECKLIST_DETECTION: Detection = {
  id: 'd-checklist',
  raw: '4 checkbox items',
  kind: 'checkbox',
  status: 'held',
  reason: 'Text extracted from VML drawn shapes. The boxes and rules around it were dropped — the text survives but unpositioned.',
  block: 15,
};

// ---------------------------------------------------------------------------
// Fidelity — what the import got wrong, per source format
// ---------------------------------------------------------------------------

export const DOCX_FIDELITY: FidelityIssue[] = [
  {
    id: 'f-shapes',
    severity: 'amber',
    title: 'A drawn checkbox list lost its boxes',
    detail: 'Four items were drawn as shapes rather than typed. The text came through; the boxes and rules did not, and the items are no longer positioned.',
    fix: 'Rebuild as a checkbox list',
    block: 15,
  },
];

export const PDF_FIDELITY: FidelityIssue[] = [
  {
    id: 'f-untagged',
    severity: 'amber',
    title: 'This PDF was exported without structure',
    detail: 'It came from Print → Save as PDF, which records no headings, lists or tables. We reconstructed reading order only. Re-exporting with Word’s Save As → PDF would preserve all of it.',
    block: null,
  },
  {
    id: 'f-table',
    severity: 'amber',
    title: 'A table here was rebuilt from its rule grid',
    detail: 'We found a 3-row grid and reconstructed the cells from the ruled lines. Column boundaries are a guess — check that nothing landed in the wrong cell.',
    fix: 'Open the table repair scaffold',
    block: 12,
  },
  {
    id: 'f-shapes',
    severity: 'amber',
    title: 'A drawn checkbox list lost its boxes',
    detail: 'Four items were drawn as shapes rather than typed. The text came through; the boxes and rules did not.',
    fix: 'Rebuild as a checkbox list',
    block: 15,
  },
];

// ---------------------------------------------------------------------------
// Derived counts — every variant renders these, so they agree
// ---------------------------------------------------------------------------

export function counts(detections: Detection[] = DETECTIONS) {
  const all = [...detections, CHECKLIST_DETECTION];
  return {
    total: all.length,
    mapped: all.filter((d) => d.status === 'mapped').length,
    needsTag: all.filter((d) => d.status === 'needs-tag').length,
    ambiguous: all.filter((d) => d.status === 'ambiguous').length,
    held: all.filter((d) => d.status === 'held').length,
  };
}

export const STATUS_COLOR: Record<DetectionStatus, string> = {
  mapped: 'teal',
  'needs-tag': 'orange',
  ambiguous: 'yellow',
  held: 'gray',
};

export const STATUS_LABEL: Record<DetectionStatus, string> = {
  mapped: 'Mapped',
  'needs-tag': 'Needs a tag',
  ambiguous: 'No field identity',
  held: 'Left as-is',
};
