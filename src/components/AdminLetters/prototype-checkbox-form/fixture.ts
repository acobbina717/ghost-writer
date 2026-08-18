/**
 * PROTOTYPE ONLY (#32) — fixture data.
 *
 * EVERY WORD HERE IS INVENTED. The real corpus is copyrighted client material
 * and this repo is public (map #16's standing rule). What is reproduced from the
 * corpus is *structure only*, per the measurements recorded on #31:
 *
 *   - the input sheet carries 21 specialist checkboxes in 7 groups
 *   - 11 of the 21 share a line with another box
 *   - the same 3-across selector appears twice, byte-identical
 *   - one group is a 2-across pick-one with ~5 characters of label in total
 *   - the sheet has one large table and several hundred paragraphs
 *   - a prose letter has at most 3 boxes, and pre-ticked ones sit on consecutive lines
 *
 * The paragraph count is abridged (~110, not 269) so the fixture stays readable;
 * it is still long enough that scrolling is a real cost, which is what variant C
 * is being judged on.
 */

/** #31: identity is a generated id; the label is authored and need not be unique. */
export interface BoxDef {
  id: string;
  label: string;
  /** `admin` = pre-ticked and locked; the specialist cannot change it. `specialist` = always starts empty. */
  mode: 'admin' | 'specialist';
  /** Only variant B authors these. A and C ignore the field entirely. */
  groupId?: string;
}

/** Only variant B has this concept. Held in the fixture so B has something to render. */
export interface GroupDef {
  id: string;
  name: string;
  rule: 'one' | 'any';
}

export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'para'; text: string }
  | { kind: 'boxLine'; lead?: string; boxes: BoxDef[]; trail?: string }
  | { kind: 'table'; head: string[]; rows: string[][] };

export interface LetterFixture {
  key: 'metro' | 'prose';
  title: string;
  subtitle: string;
  blocks: Block[];
  groups: GroupDef[];
}

// ---------------------------------------------------------------------------
// Invented boilerplate — filler that makes the document long enough to judge
// ---------------------------------------------------------------------------

const FILLER = [
  'The furnisher named above is directed to review the tradeline identified in this notice and to confirm the accuracy of every field reported to the consumer reporting agency.',
  'Where a field cannot be substantiated by the furnisher’s own records, that field must be deleted rather than modified, and the deletion must be reported in the next reporting cycle.',
  'A reinvestigation that consists solely of confirming the presence of a tradeline in the furnisher’s system does not satisfy the reasonable-investigation standard.',
  'Reporting a disputed field without the required compliance condition code is itself a reporting inaccuracy, independent of the underlying dispute.',
  'The consumer has retained copies of all correspondence and will treat a non-response as a decision not to reinvestigate.',
  'Any correction made in response to this notice must be propagated to every consumer reporting agency to which the furnisher reports, not only to the agency named here.',
  'Partial deletion of a tradeline while leaving a derogatory payment history attached to it is not an acceptable resolution.',
  'The furnisher is reminded that the date of first delinquency governs the reporting period and may not be re-aged by a transfer, sale, or assignment of the account.',
  'A balance reported as of a date earlier than the last activity date must be reconciled or removed.',
  'Where the account has been sold, the selling furnisher remains responsible for the accuracy of what it reported during the period it owned the account.',
  'The consumer requests written confirmation of the outcome of this reinvestigation at the mailing address given above.',
  'This notice is submitted in good faith and is not a request for validation of a debt.',
  'Statements made in this sheet are made on the consumer’s personal knowledge except where identified as being made on information and belief.',
  'Supporting exhibits, where indicated, are attached and incorporated by reference into this notice.',
  'The furnisher’s attention is drawn to the compliance condition codes selected in the section below, which are asserted as a matter of record.',
  'No part of this notice authorises the furnisher to contact the consumer by telephone.',
];

function filler(count: number, seed: number): Block[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: 'para' as const,
    text: FILLER[(seed + i * 3) % FILLER.length],
  }));
}

// ---------------------------------------------------------------------------
// Letter M — the input sheet. 21 specialist boxes, 7 groups, 11 sharing a line.
// ---------------------------------------------------------------------------

/** The 3-across selector that appears twice, identically. This is the failure to design against. */
const BUREAU_LABELS = ['Equifax', 'Experian', 'TransUnion'];
const BUREAU_LEAD = 'Furnish this correction to:';

const metroGroups: GroupDef[] = [
  { id: 'g-furnish-1', name: 'Furnish to — Notice of correction', rule: 'any' },
  { id: 'g-status', name: 'Account status as reported', rule: 'one' },
  { id: 'g-reason', name: 'Reason for dispute', rule: 'any' },
  { id: 'g-furnish-2', name: 'Furnish to — Deletion request', rule: 'any' },
  { id: 'g-condition', name: 'Compliance condition code', rule: 'one' },
  { id: 'g-window', name: 'Reinvestigation window', rule: 'one' },
  { id: 'g-exhibits', name: 'Exhibits attached', rule: 'any' },
];

function box(id: string, label: string, groupId: string, mode: BoxDef['mode'] = 'specialist'): BoxDef {
  return { id, label, mode, groupId };
}

const metroBlocks: Block[] = [
  { kind: 'heading', text: 'Metro 2 reporting correction — consumer input sheet' },
  {
    kind: 'para',
    text: 'Submitted by {{client_name}} of {{client_address}} on {{current_date}}. This sheet accompanies the dispute correspondence of the same date and records the corrections the consumer asserts are required under the reporting standard.',
  },
  ...filler(6, 0),

  { kind: 'heading', text: 'Section 1 — Distribution' },
  ...filler(3, 4),
  {
    kind: 'boxLine',
    lead: BUREAU_LEAD,
    boxes: BUREAU_LABELS.map((l, i) => box(`cb-f1-${i}`, l, 'g-furnish-1')),
  },
  ...filler(9, 2),

  { kind: 'heading', text: 'Section 2 — Account status as reported' },
  ...filler(4, 7),
  { kind: 'boxLine', boxes: [box('cb-st-0', 'Open', 'g-status')] },
  { kind: 'boxLine', boxes: [box('cb-st-1', 'Closed by consumer', 'g-status')] },
  { kind: 'boxLine', boxes: [box('cb-st-2', 'Paid in full', 'g-status')] },
  { kind: 'boxLine', boxes: [box('cb-st-3', 'Charged off', 'g-status')] },
  ...filler(7, 1),

  { kind: 'heading', text: 'Section 3 — Fields under dispute' },
  {
    kind: 'para',
    text: 'Each row below states the value as currently reported and the value the consumer asserts is correct. Rows left blank are not in dispute.',
  },
  {
    kind: 'table',
    head: ['Field', 'As reported', 'Asserted correct'],
    rows: [
      ['Account number', '****4417', '****4417'],
      ['Date opened', '03/2019', '03/2019'],
      ['Date of first delinquency', '11/2021', '04/2022'],
      ['High credit', '4,200', '4,200'],
      ['Current balance', '3,880', '0'],
      ['Amount past due', '640', '0'],
      ['Scheduled monthly payment', '145', '145'],
      ['Actual payment amount', '0', '145'],
      ['Account type', 'Revolving', 'Revolving'],
      ['Portfolio type', 'Open', 'Revolving'],
      ['Terms duration', 'REV', 'REV'],
      ['Payment rating', '4', '0'],
      ['Payment history profile', 'B', '0'],
      ['Account status code', '93', '13'],
      ['Compliance condition code', '(blank)', 'XB'],
      ['Special comment code', '(blank)', '(blank)'],
      ['Consumer information indicator', '(blank)', '(blank)'],
      ['Date closed', '(blank)', '08/2023'],
      ['Date of last payment', '09/2021', '07/2023'],
      ['Date of account information', '05/2024', '05/2024'],
      ['Original creditor name', '(blank)', 'Northgate Retail Card'],
      ['Sold-to name', 'Verrick Asset Group', 'Verrick Asset Group'],
      ['ECOA code', '2', '1'],
    ],
  },
  ...filler(5, 9),

  { kind: 'heading', text: 'Section 4 — Reason for dispute' },
  ...filler(3, 11),
  { kind: 'boxLine', boxes: [box('cb-rs-0', 'This account is not mine', 'g-reason')] },
  { kind: 'boxLine', boxes: [box('cb-rs-1', 'Balance is incorrect', 'g-reason')] },
  { kind: 'boxLine', boxes: [box('cb-rs-2', 'Never late as reported', 'g-reason')] },
  { kind: 'boxLine', boxes: [box('cb-rs-3', 'Duplicate of another tradeline', 'g-reason')] },
  ...filler(11, 5),

  { kind: 'heading', text: 'Section 5 — Deletion request' },
  ...filler(4, 13),
  {
    // Byte-identical to the Section 1 line. Same lead, same three labels.
    kind: 'boxLine',
    lead: BUREAU_LEAD,
    boxes: BUREAU_LABELS.map((l, i) => box(`cb-f2-${i}`, l, 'g-furnish-2')),
  },
  ...filler(8, 3),

  { kind: 'heading', text: 'Section 6 — Compliance condition' },
  ...filler(3, 6),
  { kind: 'boxLine', boxes: [box('cb-cc-0', 'XB — account information disputed by consumer', 'g-condition')] },
  { kind: 'boxLine', boxes: [box('cb-cc-1', 'XH — account previously in dispute, now resolved', 'g-condition')] },
  ...filler(6, 12),
  {
    // ~5 characters of label in total. Nothing here says what Y or N answers.
    kind: 'boxLine',
    lead: 'Reinvestigation completed within the statutory window:',
    boxes: [box('cb-wn-0', 'Y', 'g-window'), box('cb-wn-1', 'N', 'g-window')],
  },
  ...filler(9, 8),

  { kind: 'heading', text: 'Section 7 — Exhibits' },
  ...filler(2, 14),
  {
    kind: 'boxLine',
    lead: 'Attached:',
    boxes: [
      box('cb-ex-0', 'A — statement', 'g-exhibits'),
      box('cb-ex-1', 'B — correspondence', 'g-exhibits'),
      box('cb-ex-2', 'C — identity affidavit', 'g-exhibits'),
    ],
  },
  ...filler(10, 10),
  { kind: 'para', text: 'Signed under penalty of perjury by {{client_name}} on {{current_date}}.' },
];

export const METRO: LetterFixture = {
  key: 'metro',
  title: 'Metro 2 correction — consumer input sheet',
  subtitle: '21 checkboxes · 7 groups · 11 boxes share a line · 23-row table',
  blocks: metroBlocks,
  groups: metroGroups,
};

// ---------------------------------------------------------------------------
// Letter P — an ordinary prose letter. 3 boxes: 2 admin pre-ticked, 1 specialist.
// ---------------------------------------------------------------------------

const proseGroups: GroupDef[] = [
  { id: 'g-basis', name: 'Basis of this request', rule: 'any' },
  { id: 'g-delivery', name: 'Delivery', rule: 'one' },
];

const proseBlocks: Block[] = [
  { kind: 'heading', text: 'Request for reinvestigation' },
  { kind: 'para', text: '{{current_date}}' },
  { kind: 'para', text: '{{client_name}}\n{{client_address}}' },
  {
    kind: 'para',
    text: 'To the reinvestigation department: I am writing about the tradeline reported by {{item_creditor_name}} under account {{item_account_number}}, which appears on the file you maintain in my name.',
  },
  ...filler(4, 2),
  { kind: 'para', text: 'This request is made on the following basis:' },
  { kind: 'boxLine', boxes: [box('cb-ba-0', 'The account is not mine', 'g-basis', 'admin')] },
  { kind: 'boxLine', boxes: [box('cb-ba-1', 'The reported balance is inaccurate', 'g-basis', 'admin')] },
  ...filler(5, 6),
  {
    kind: 'boxLine',
    lead: 'I am enclosing supporting documentation with this letter:',
    boxes: [box('cb-de-0', 'Enclosures attached', 'g-delivery')],
  },
  ...filler(3, 11),
  { kind: 'para', text: 'Sincerely,\n{{client_name}}' },
];

export const PROSE: LetterFixture = {
  key: 'prose',
  title: 'Reinvestigation request',
  subtitle: '3 checkboxes · 2 pre-ticked by the admin · 1 for the specialist',
  blocks: proseBlocks,
  groups: proseGroups,
};

export const FIXTURES: Record<'metro' | 'prose', LetterFixture> = { metro: METRO, prose: PROSE };

// ---------------------------------------------------------------------------
// Derived helpers
// ---------------------------------------------------------------------------

export function allBoxes(fixture: LetterFixture): BoxDef[] {
  return fixture.blocks.flatMap((b) => (b.kind === 'boxLine' ? b.boxes : []));
}

/** The whole line a box sits on — what variant A shows as context and variant C derives from. */
export function lineContext(fixture: LetterFixture, boxId: string): string {
  for (const b of fixture.blocks) {
    if (b.kind !== 'boxLine') continue;
    if (!b.boxes.some((x) => x.id === boxId)) continue;
    return [b.lead, b.boxes.map((x) => x.label).join(' / '), b.trail].filter(Boolean).join(' ');
  }
  return '';
}

/** The nearest heading above a box — the structure the document already carries for free. */
export function sectionOf(fixture: LetterFixture, boxId: string): string {
  let heading = '';
  for (const b of fixture.blocks) {
    if (b.kind === 'heading') heading = b.text;
    if (b.kind === 'boxLine' && b.boxes.some((x) => x.id === boxId)) return heading;
  }
  return heading;
}

export function paragraphCount(fixture: LetterFixture): number {
  return fixture.blocks.filter((b) => b.kind === 'para' || b.kind === 'boxLine').length;
}
