// PROTOTYPE — see README.md. Pure module, no I/O.

import { normaliseLabel, type Candidate } from './detector';

/**
 * The closed tag set, from src/lib/hydrateTemplate.ts, plus the two halves of the
 * address ruled in while resolving #24. Both are pure derivations of fields the
 * specialist already enters — formatAddress() already computes exactly these two
 * halves from address1/address2/city/state/zipCode.
 */
export type Field =
  | 'client_name'
  | 'first_name'
  | 'last_name'
  | 'client_address'
  | 'client_street'
  | 'client_city_state_zip'
  | 'client_ssn'
  | 'client_dob'
  | 'client_email'
  | 'client_phone'
  | 'current_date'
  | 'creditor_list'
  | 'item_number'
  | 'item_creditor_name'
  | 'item_account_number'
  | 'item_inquiry_date'
  | 'item_date_opened'
  | 'item_balance'
  | 'item_months_late'
  | 'item_month_late';

export type Dictionary = Map<string, Field>;

/**
 * The dictionary that would ship in the box.
 *
 * Written from the tag names plus ordinary English synonyms — deliberately NOT
 * back-fitted to the corpus. Corpus-specific oddities ("your@email", "Your Date",
 * "Consumer Printed Name", "Your City, State, Zip-code") are excluded on purpose:
 * including them would inflate the held-out score into a lie. Those are exactly the
 * entries the admin is expected to add.
 */
export const SEED_ENTRIES: [string, Field][] = [
  ['name', 'client_name'],
  ['full name', 'client_name'],
  ['legal name', 'client_name'],
  ['full legal name', 'client_name'],
  ['client name', 'client_name'],
  ['consumer name', 'client_name'],
  ['your name', 'client_name'],
  ['first name', 'first_name'],
  ['last name', 'last_name'],
  ['address', 'client_address'],
  ['your address', 'client_address'],
  ['client address', 'client_address'],
  ['mailing address', 'client_address'],
  ['street address', 'client_street'],
  ['city, state, zip', 'client_city_state_zip'],
  ['city, state, zip code', 'client_city_state_zip'],
  ['city state zip', 'client_city_state_zip'],
  ['ssn', 'client_ssn'],
  ['social security number', 'client_ssn'],
  ['last 4 of ssn', 'client_ssn'],
  ['date of birth', 'client_dob'],
  ['dob', 'client_dob'],
  ['email', 'client_email'],
  ['email address', 'client_email'],
  ['e-mail', 'client_email'],
  ['phone', 'client_phone'],
  ['phone number', 'client_phone'],
  ['telephone', 'client_phone'],
  ['date', 'current_date'],
  ["today's date", 'current_date'],
  ['creditor', 'item_creditor_name'],
  ['creditor name', 'item_creditor_name'],
  ['name of creditor', 'item_creditor_name'],
  ['furnisher name', 'item_creditor_name'],
  ['account number', 'item_account_number'],
  ['last four digits', 'item_account_number'],
  ['last 4 digits', 'item_account_number'],
];

export function seedDictionary(): Dictionary {
  return new Map(SEED_ENTRIES.map(([k, v]) => [normaliseLabel(k), v]));
}

/** Add the admin's confirmed mappings from letters already reviewed. */
export function extend(dict: Dictionary, entries: [string, Field][]): Dictionary {
  const next = new Map(dict);
  for (const [label, field] of entries) next.set(normaliseLabel(label), field);
  return next;
}

export function lookup(dict: Dictionary, label: string): Field | null {
  return dict.get(label) ?? null;
}

/** How many paragraphs apart the two halves of an address may sit. */
const SIBLING_WINDOW = 3;

const CITY_ZIP = /\bcity\b[\s,]*.*\bzip/i;
const ADDRESS_ANY = /\baddress\b/i;
/** "Email Address" contains the word "address" and is not one. So do web/IP addresses. */
const NOT_A_POSTAL_ADDRESS = /\b(e-?mail|web|ip|url|website)\b/i;

/**
 * Address markers are resolved STRUCTURALLY, never by dictionary lookup.
 *
 * Measured, and the reason this exists: a dictionary gets letter 05 wrong. "[Your
 * Address]" is the street half in letter 03 and the WHOLE address in letter 05 —
 * identical label, different tag. Whichever meaning the dictionary learns first is
 * wrong for the other letter, and learning letter 03's meaning would render letter
 * 05's client with a street and no city, state or ZIP. That is a silent corruption,
 * which is the one failure mode this detector must not have.
 *
 * The document resolves it and the dictionary cannot, so this pass wins outright.
 * Returns null for non-address labels, leaving them to the dictionary.
 */
export function classifyAddress(
  label: string,
  para: number,
  allMarkers: { label: string; para: number }[],
): Field | null {
  if (NOT_A_POSTAL_ADDRESS.test(label)) return null;
  const isCityZip = CITY_ZIP.test(label);
  const isAddress = ADDRESS_ANY.test(label);

  // Names both parts, e.g. "[CONSUMER ADDRESS, CITY, STATE ZIP]" — the composite.
  if (isAddress && isCityZip) return 'client_address';
  if (isCityZip) return 'client_city_state_zip';
  if (!isAddress) return null;

  // Bare "address": street half only if its city/state/zip sibling follows nearby.
  const hasSibling = allMarkers.some(
    (m) =>
      CITY_ZIP.test(m.label) &&
      !ADDRESS_ANY.test(m.label) &&
      m.para >= para &&
      m.para <= para + SIBLING_WINDOW,
  );
  return hasSibling ? 'client_street' : 'client_address';
}

