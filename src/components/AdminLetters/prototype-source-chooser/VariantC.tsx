'use client';

/**
 * PROTOTYPE ONLY (#21) — Variant C: a persistent Source row in Letter Settings.
 *
 * Not on the option list in the ticket; added as the third structural answer.
 * No extra screen, no overlay: source is just another setting, sitting with
 * Title / Dispute Types / CRAs. It stays available *after* the canvas has
 * content — which the other two do not: A is gone once you enter, B is gone
 * once you type. That matters if an admin types a bit, then remembers the DOCX.
 */

import { useState } from 'react';
import { Button, Group, Stack, Text } from '@mantine/core';
import { IconHistory, IconPencil, IconUpload } from '@tabler/icons-react';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
import { FW } from '@/theme/ghost-theme';
import {
  FilePickerModal,
  InterruptModal,
  ParsingIndicator,
  VerdictBanner,
  useFakeImport,
} from './import-stub';

export const NAME = 'Source row in Letter Settings';

export function VariantC({ ctx }: { ctx: 'letter' | 'version' }) {
  const [seed, setSeed] = useState<string | null>(null);
  const [source, setSource] = useState<'blank' | 'upload' | 'version'>('blank');
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);

  const slot = (
    <Stack gap="xs">
      <Text fw={FW.LABEL} size="sm">Source</Text>
      <Group gap="xs">
        <Button
          size="compact-sm"
          variant={source === 'blank' ? 'filled' : 'default'}
          leftSection={<IconPencil size={14} />}
          onClick={() => setSource('blank')}
        >
          Blank
        </Button>
        <Button
          size="compact-sm"
          variant={source === 'upload' ? 'filled' : 'default'}
          leftSection={<IconUpload size={14} />}
          onClick={() => { setSource('upload'); openPicker(); }}
        >
          Upload a file
        </Button>
        <Button
          size="compact-sm"
          variant={source === 'version' ? 'filled' : 'default'}
          leftSection={<IconHistory size={14} />}
          disabled={ctx !== 'version'}
          onClick={() => { setSource('version'); setSeed('<p>[Seeded from v3 — prototype stub]</p>'); }}
        >
          {ctx === 'version' ? 'From v3' : 'From a previous version'}
        </Button>
      </Group>

      {state.phase === 'parsing' && <ParsingIndicator file={state.file} />}
      {state.phase === 'done' && <VerdictBanner file={state.file} onDismiss={reset} />}

      <FilePickerModal opened={state.phase === 'picking'} onClose={reset} onPick={pick} />
      <InterruptModal
        file={state.phase === 'interrupt' ? state.file : null}
        onImportAnyway={() => state.phase === 'interrupt' && parse(state.file)}
        onCancel={reset}
      />
    </Stack>
  );

  return <LetterForm mode="create" prototypeSeedContent={seed} prototypeSettingsSlot={slot} />;
}
