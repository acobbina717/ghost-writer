'use client';

/**
 * PROTOTYPE ONLY (#33) — the settings block #28 moved onto the base screen.
 *
 * Real field list, measured from `LetterForm.tsx:421-455`, not invented:
 *   Title (required) · Dispute Types (required) · Applicable CRAs (required)
 *   · Max Dispute Items (optional)
 *
 * That is FOUR fields, not the six #33's body claims — worth knowing, because
 * "six fields plus three source rows will re-crowd the screen" was the ticket's
 * stated risk and the real number is smaller. A fifth arrives only if #48 lands
 * a recommended delivery channel; #23's changeNote is version-only and fires at
 * publish, so it never appears here.
 *
 * Real options from `convex/constants.ts` and `src/lib/constants.ts` so the
 * density is honest. No mutations — nothing here saves.
 */

import { useState } from 'react';
import { MultiSelect, NumberInput, Stack, TextInput, Group } from '@mantine/core';
import { DISPUTE_TYPES } from '../../../../convex/constants';
import { CRA_OPTIONS } from '@/lib/constants';

export interface SettingsValue {
  title: string;
  disputeTypes: string[];
  applicableCRAs: string[];
  maxDisputeItems: number | undefined;
}

export const EMPTY_SETTINGS: SettingsValue = {
  title: '',
  disputeTypes: [],
  applicableCRAs: [],
  maxDisputeItems: undefined,
};

/** True once Save draft would stop hard-failing (`validateSettings`, LetterForm.tsx:217). */
export function settingsComplete(value: SettingsValue) {
  return (
    value.title.trim().length > 0 &&
    value.disputeTypes.length > 0 &&
    value.applicableCRAs.length > 0
  );
}

/**
 * `layout="stacked"` — full width, one field per row (Variant A/C).
 * `layout="paired"`  — the two MultiSelects share a row, as LetterForm does today.
 */
export function SettingsFields({
  value,
  onChange,
  layout = 'paired',
}: {
  value: SettingsValue;
  onChange: (next: SettingsValue) => void;
  layout?: 'stacked' | 'paired';
}) {
  const set = (patch: Partial<SettingsValue>) => onChange({ ...value, ...patch });

  const disputeTypesField = (
    <MultiSelect
      label="Dispute Types"
      placeholder="What is this letter for?"
      data={[...DISPUTE_TYPES]}
      value={value.disputeTypes}
      onChange={(v) => set({ disputeTypes: v })}
      required
    />
  );

  const crasField = (
    <MultiSelect
      label="Applicable CRAs"
      placeholder="Who does it go to?"
      data={CRA_OPTIONS}
      value={value.applicableCRAs}
      onChange={(v) => set({ applicableCRAs: v })}
      required
    />
  );

  return (
    <Stack gap="md">
      <TextInput
        label="Title"
        placeholder="e.g., Medical Debt Dispute Letter"
        value={value.title}
        onChange={(e) => set({ title: e.target.value })}
        required
      />
      {layout === 'paired' ? (
        <Group grow align="flex-start">
          {disputeTypesField}
          {crasField}
        </Group>
      ) : (
        <>
          {disputeTypesField}
          {crasField}
        </>
      )}
      <NumberInput
        label="Max Dispute Items Per Letter"
        description="Limit how many items can be included per CRA."
        placeholder="No limit"
        value={value.maxDisputeItems ?? ''}
        onChange={(v) => set({ maxDisputeItems: v === '' ? undefined : Number(v) })}
        min={1}
        max={20}
        w={280}
      />
    </Stack>
  );
}

/** The published versions a new-version screen can seed from (#23: any, defaulting to latest). */
export interface FakeVersion {
  id: string;
  label: string;
  publishedAt: string;
  successRate: number;
  usageCount: number;
}

export const FAKE_VERSIONS: FakeVersion[] = [
  { id: 'v3', label: 'v3', publishedAt: '12 Jul 2026', successRate: 61, usageCount: 34 },
  { id: 'v2', label: 'v2', publishedAt: '28 Apr 2026', successRate: 44, usageCount: 112 },
  { id: 'v1', label: 'v1', publishedAt: '3 Feb 2026', successRate: 58, usageCount: 209 },
];

export const LATEST_VERSION = FAKE_VERSIONS[0];

/** Synthetic. The letter a new version supersedes — invented, never corpus text. */
export const FAKE_LETTER_TITLE = 'Reinvestigation Demand — Late Payment';

export function seedHtml(versionLabel: string) {
  return `<p>[Seeded from ${versionLabel} — prototype stub. Synthetic text only.]</p>`;
}

/** State shared by every variant, so the switcher compares shapes and not behaviour. */
export function useBaseScreen() {
  const [entered, setEntered] = useState(false);
  const [seed, setSeed] = useState<string | null>(null);
  const [settings, setSettings] = useState<SettingsValue>(EMPTY_SETTINGS);
  return { entered, setEntered, seed, setSeed, settings, setSettings };
}
