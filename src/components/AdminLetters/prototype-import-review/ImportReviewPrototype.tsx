'use client';

/**
 * PROTOTYPE ONLY (#25) — "After an import, how does the admin review and
 * correct what the importer detected?"
 *
 * Three variants of the post-import state of the letter editor, switchable via
 * `?variant=A|B|C` on the real `/admin/letters/new` route, inside the real app
 * shell and the real Letter Settings chrome.
 *
 * A second axis rides alongside: `?src=docx|pdf`. The ticket asks whether the
 * review UI should differ by source format, so every variant renders both — a
 * DOCX import carries one fidelity warning, a PDF import carries three,
 * including a document-wide one. Flip it from the switcher bar.
 *
 * Never merge to main. Branch: `prototype/import-review`.
 */

import { Suspense } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import {
  Badge,
  Button,
  Group,
  MultiSelect,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconFlask, IconUpload } from '@tabler/icons-react';
import { PrototypeSwitcher } from '@/components/PrototypeSwitcher';
import { CRA_OPTIONS } from '@/lib/constants';
import { DISPUTE_TYPES } from '../../../../convex/constants';
import { VariantA, VARIANT_A_NAME } from './VariantA';
import { VariantB, VARIANT_B_NAME } from './VariantB';
import { VariantC, VARIANT_C_NAME } from './VariantC';
import { DOCX_FIDELITY, PDF_FIDELITY } from './fixture';

const VARIANTS = [
  { key: 'A', name: VARIANT_A_NAME },
  { key: 'B', name: VARIANT_B_NAME },
  { key: 'C', name: VARIANT_C_NAME },
];

function Inner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const variant = searchParams.get('variant') ?? 'A';
  const src = searchParams.get('src') === 'pdf' ? 'pdf' : 'docx';

  const fidelity = src === 'pdf' ? PDF_FIDELITY : DOCX_FIDELITY;
  const sourceLabel =
    src === 'pdf' ? 'Imported from PDF — approximate' : 'Imported from Word';

  const setSrc = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('src', next);
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <Stack gap="xl" pb={120}>
      {/* Real chrome, copied from LetterForm so the variants are judged at real density. */}
      <Group justify="space-between">
        <div>
          <Title order={1} mb="xs">
            Create New Letter
          </Title>
          <Text c="dimmed" size="sm">
            Create a new dispute letter template with smart tags.
          </Text>
        </div>
        <Group>
          <Button variant="subtle" leftSection={<IconArrowLeft size={16} />}>
            Cancel
          </Button>
          <Button variant="light" leftSection={<IconFlask size={16} />}>
            Test Generation
          </Button>
          <Button variant="light" leftSection={<IconDeviceFloppy size={16} />}>
            Save Draft
          </Button>
          <Button leftSection={<IconUpload size={16} />}>Publish Version</Button>
        </Group>
      </Group>

      <Paper withBorder p="lg">
        <Group justify="space-between" mb="md">
          <Title order={3}>Letter Settings</Title>
          <Badge variant="light" color="gray">
            {sourceLabel}
          </Badge>
        </Group>
        <Stack gap="md">
          <TextInput
            label="Title"
            value="Reinsertion Dispute — Bureau"
            readOnly
            required
          />
          <Group grow align="flex-start">
            <MultiSelect
              label="Dispute Types"
              data={[...DISPUTE_TYPES]}
              value={[DISPUTE_TYPES[0]]}
              readOnly
              required
            />
            <MultiSelect
              label="Applicable CRAs"
              data={CRA_OPTIONS}
              value={CRA_OPTIONS.map((option) => option.value)}
              readOnly
              required
            />
          </Group>
        </Stack>
      </Paper>

      {variant === 'A' && <VariantA fidelity={fidelity} />}
      {variant === 'B' && <VariantB fidelity={fidelity} sourceLabel={sourceLabel} />}
      {variant === 'C' && <VariantC fidelity={fidelity} sourceLabel={sourceLabel} />}

      <PrototypeSwitcher
        variants={VARIANTS}
        current={variant}
        extra={
          <SegmentedControl
            size="xs"
            value={src}
            onChange={setSrc}
            data={['docx', 'pdf']}
          />
        }
      />
    </Stack>
  );
}

export function ImportReviewPrototype() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
