/**
 * PROTOTYPE ONLY (#28) — remove with branch `prototype/authoring-screen`.
 *
 * Synthetic fixture. NOTHING here is corpus text — the real letters are
 * copyrighted client material and this repo is public. The numbers below are
 * the *measured* figures from closed tickets (#24, #25, #27, #31, #34); the
 * prose is invented to match the shape and length of a real template so the
 * variants are judged at real density rather than in a vacuum.
 */

/** Roughly two pages of template — enough to make scrolling and preview real. */
export const FIXTURE_CONTENT = `
<p style="text-align: right">{{current_date}}</p>
<p></p>
<p>{{client_name}}<br />{{client_address}}<br />SSN: {{client_ssn}} &nbsp;&nbsp; DOB: {{client_dob}}</p>
<p></p>
<p>Experian<br />P.O. Box 4500<br />Allen, TX 75013</p>
<p></p>
<h2>Re: Request for investigation of inaccurate information</h2>
<p></p>
<p>To whom it may concern,</p>
<p>I am writing to dispute information appearing on my consumer file. I have reviewed
the report you provided and the items listed below are inaccurate, incomplete, or cannot
be verified. Under <strong>15 U.S.C. § 1681i(a)</strong> you are required to conduct a
reasonable investigation of each disputed item and to delete or modify any information
that cannot be verified within thirty days of receipt of this notice.</p>
<p>The following accounts are disputed: {{creditor_list}}.</p>
<p></p>
<!--dispute_block_start-->
<p><strong>{{item_creditor_name}}</strong> — account {{item_account_number}}, opened
{{item_date_opened}}, reported balance {{item_balance}}. This account is reported
inaccurately and I request that it be investigated in full, including the date of first
delinquency and the payment history as furnished.</p>
<!--dispute_block_end-->
<p></p>
<p>Please note that a response indicating the item has been &ldquo;verified&rdquo; without a
description of the procedure used does not satisfy your obligation under
<strong>15 U.S.C. § 1681i(a)(7)</strong>. I am requesting a description of the procedure
used to determine the accuracy and completeness of the information, including the business
name, address, and telephone number of any furnisher contacted.</p>
<p>I have enclosed a copy of my identification and proof of address to assist you in
locating my file. Please direct all correspondence regarding this matter to the address
above.</p>
<p>Should you determine that any of the disputed items are inaccurate, I request that you
provide me with an updated copy of my consumer file at no charge, and that you notify all
parties who have received a report containing the disputed information within the last six
months, as provided under <strong>15 U.S.C. § 1681i(d)</strong>.</p>
<p></p>
<p>Sincerely,</p>
<p></p>
<p>_______________________________</p>
<p>{{client_name}}<br />{{client_phone}} &nbsp;&nbsp; {{client_email}}</p>
`.trim();

export const FIXTURE_SETTINGS = {
  title: 'Metro 2 Compliance Dispute — Round 1',
  disputeTypes: ['Collection', 'Charge-off'],
  applicableCRAs: ['experian', 'equifax', 'transunion'],
  /** Hard cap — blocks generation (#22). */
  maxDisputeItems: 12,
  /** Advisory only, never enforced (#22). */
  recommendedMaxItems: 8,
  /** #48 — admin's recommended channel, still an open grill; shown as a slot. */
  recommendedChannel: 'mail',
};

/**
 * #25's banner counts, taken from #24's leave-one-letter-out measurement:
 * a fresh letter reviews as confirm 44, ignore 35, hand-map 11, correct 0.
 */
export const FIXTURE_IMPORT = {
  sourceName: 'metro2-round-1.docx',
  markersFound: 90,
  mapped: 44,
  needsTag: 11,
  leftAsIs: 35,
  /** #27 / #30 — one contract, three verdicts. Amber is located to a page. */
  verdict: 'amber' as 'green' | 'amber' | 'red',
  warnings: [
    { page: 1, text: 'Drawn shapes on page 1 were not reconstructed — 4 checkboxes need re-placing.' },
    { page: 2, text: 'Running header and footer recovered from the source; review before publishing.' },
  ],
  /** #31 — literal markers survive import as text; count reported in the banner. */
  literalCheckboxMarkers: 4,
};

/** The mapped list #25 requires be expandable inline, collapsed by default. */
export const FIXTURE_MAPPED = [
  { marker: '[Date]', tag: '{{current_date}}' },
  { marker: '[Your Name]', tag: '{{client_name}}' },
  { marker: '[Your Address]', tag: '{{client_address}}' },
  { marker: '[Social Security Number]', tag: '{{client_ssn}}' },
  { marker: '[Date of Birth]', tag: '{{client_dob}}' },
  { marker: '[Phone]', tag: '{{client_phone}}' },
  { marker: '[Email Address]', tag: '{{client_email}}' },
  { marker: '[Creditor Name]', tag: '{{item_creditor_name}}' },
  { marker: '[Account #]', tag: '{{item_account_number}}' },
  { marker: '[Date Opened]', tag: '{{item_date_opened}}' },
];

/** Markers with no tag in the closed set — the 11 that need a decision. */
export const FIXTURE_NEEDS_TAG = [
  { marker: '[Bureau Address]', reason: 'no such tag in the closed set' },
  { marker: '[Report Number]', reason: 'no such tag in the closed set' },
  { marker: '[Enclosure List]', reason: 'ambiguous — could be several tags' },
];

/**
 * #34 — a version carries a usage count, and the badge gates its actions on it.
 * `usageCount > 0` disables *Unpublish & edit*, with the reason on hover.
 */
export const FIXTURE_VERSIONS = [
  { id: 'v1', versionNumber: 1, usageCount: 214, successRate: 0.41, changeNote: 'Initial version.' },
  { id: 'v2', versionNumber: 2, usageCount: 96, successRate: 0.52, changeNote: 'Added the § 1681i(a)(7) procedure request.' },
  { id: 'v3', versionNumber: 3, usageCount: 0, successRate: null, changeNote: 'Tightened the opening paragraph.' },
];

export const CRA_LABEL: Record<string, string> = {
  experian: 'Experian',
  equifax: 'Equifax',
  transunion: 'TransUnion',
};

/**
 * The six header actions on `LetterForm.tsx:352-392` today, plus the three this
 * map has since added. Nine is the number every variant has to answer for.
 */
export const ACTIONS = [
  { key: 'cancel', label: 'Cancel', origin: 'today' },
  { key: 'new-version', label: 'Create New Version', origin: 'today' },
  { key: 'compare', label: 'Compare Versions', origin: 'today' },
  { key: 'test', label: 'Test Generation', origin: 'today' },
  { key: 'save', label: 'Save Draft', origin: 'today' },
  { key: 'publish', label: 'Publish Version', origin: 'today' },
  { key: 'revise', label: 'Revise', origin: '#34' },
  { key: 'import', label: 'Re-import Source', origin: '#21' },
  { key: 'checkbox', label: 'Insert Checkbox', origin: '#31' },
] as const;
