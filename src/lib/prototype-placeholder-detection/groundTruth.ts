// PROTOTYPE — see README.md.
//
// Hand-labelled: every distinct marker in the corpus, mapped to the closed tag it
// SHOULD become, or null where no tag in the closed set means it. `null` covers three
// different reasons, kept separate in `WHY_NULL` because they argue for different
// product responses.
//
// Labels are normalised (see normaliseLabel). Letter text is never reproduced here —
// only the markers themselves, which are structural metadata.

import type { Field } from './dictionary';

export type Letter = '01' | '02' | '03' | '04' | '05';

export const GROUND_TRUTH: Record<Letter, Record<string, Field | null>> = {
  '01': {
    insert: null,
    'credit reporting agency / furnisher': null,
    'your full legal name': 'client_name',
    date: 'current_date',
    'street address': 'client_street',
    'city, state, zip': 'client_city_state_zip',
    'phone number': 'client_phone',
    'email address': 'client_email',
    'e.g., transunion, llc and experian solution services, inc., as applicable': null,
    'date - 30 days from mailing': null,
  },
  '02': {
    xxxx: 'item_account_number',
    'consumer full legal name': 'client_name',
    'consumer address, city, state zip': 'client_address',
    'mm/dd/yyyy': null,
    date: 'current_date',
    'date originally disputed': null,
    'creditor name': 'item_creditor_name',
    'date of deletion': null,
    'date of reinsertion': null,
    'consumer signature': null,
    'consumer printed name': 'client_name',
  },
  '03': {
    'name of creditor': 'item_creditor_name',
    'last four digits': 'item_account_number',
    'if available': null,
    'if applicable': null,
    'your name': 'client_name',
    // street half — a city/state/zip marker follows within 3 paragraphs
    'your address': 'client_street',
    'your city, state, zip-code': 'client_city_state_zip',
    'your email': 'client_email',
    'your@email': 'client_email',
    'your social security number': 'client_ssn',
    'your date of birth': 'client_dob',
    'your date': 'current_date',
    state: null,
    'last 4 of ssn': 'client_ssn',
    'phone number': 'client_phone',
    'notary seal': null,
  },
  '04': {
    'consumer full legal name': 'client_name',
    date: 'current_date',
    'creditor name': 'item_creditor_name',
    'ftc report confirmation number': null,
    'street address': 'client_street',
    'city, state, zip': 'client_city_state_zip',
    'phone number': 'client_phone',
    'email address': 'client_email',
    'account number - last 4 digits only: xxxx-xxxx-xxxx-####': 'item_account_number',
    'date ftc report filed': null,
    'confirmation number': null,
    'if applicable': null,
  },
  '05': {
    'mm/dd/yyyy': null,
    'mm/yyyy': null,
    'your name': 'client_name',
    // whole address — nothing follows it, unlike letter 03's identical label
    'your address': 'client_address',
    'your email': 'client_email',
    'transunion / experian / equifax': null,
    'creditor name': 'item_creditor_name',
    'notary seal': null,
  },
};

/** Why a marker has no tag. Different reasons want different product responses. */
export const WHY_NULL: Record<string, 'no-such-tag' | 'not-a-value' | 'ambiguous'> = {
  insert: 'ambiguous',
  'credit reporting agency / furnisher': 'no-such-tag',
  'e.g., transunion, llc and experian solution services, inc., as applicable': 'not-a-value',
  'date - 30 days from mailing': 'no-such-tag',
  'mm/dd/yyyy': 'ambiguous',
  'mm/yyyy': 'ambiguous',
  'date originally disputed': 'no-such-tag',
  'date of deletion': 'no-such-tag',
  'date of reinsertion': 'no-such-tag',
  'consumer signature': 'not-a-value',
  'if available': 'not-a-value',
  'if applicable': 'not-a-value',
  state: 'ambiguous',
  'notary seal': 'not-a-value',
  'ftc report confirmation number': 'no-such-tag',
  'date ftc report filed': 'no-such-tag',
  'confirmation number': 'no-such-tag',
  'transunion / experian / equifax': 'not-a-value',
};

/**
 * Markers that are one half of a composite tag. `client_address` renders street, city,
 * state and ZIP as one string (formatAddress), but three letters split it across two
 * markers. Mapping both to client_address duplicates the whole address.
 */
export const COMPOSITE_HALVES = new Set([
  'street address',
  'city, state, zip',
  'your address',
  'your city, state, zip-code',
]);
