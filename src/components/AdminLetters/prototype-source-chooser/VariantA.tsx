'use client';

/**
 * PROTOTYPE ONLY (#21) — Variant A: a preceding chooser screen.
 *
 * `/admin/letters/new` shows stacked choices first; the editor only loads after
 * one is taken. Explicit and impossible to miss; costs a screen every time.
 */

import { useState } from 'react';
import { Button, Group, Paper, Stack, Text, Title, UnstyledButton } from '@mantine/core';
import {
  IconChevronRight,
  IconHistory,
  IconPencil,
  IconUpload,
} from '@tabler/icons-react';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
import {
  FilePickerModal,
  InterruptModal,
  ParsingIndicator,
  VerdictBanner,
  useFakeImport,
} from './import-stub';

export const NAME = 'Preceding chooser screen';

function ChoiceRow({
  icon,
  title,
  description,
  onClick,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <UnstyledButton onClick={disabled ? undefined : onClick} style={{ opacity: disabled ? 0.45 : 1 }}>
      <Paper withBorder p="lg">
        <Group wrap="nowrap" gap="lg">
          <div style={{ color: 'var(--text-muted)' }}>{icon}</div>
          <div style={{ flex: 1 }}>
            <Text fw={700}>{title}</Text>
            <Text size="sm" c="dimmed">{description}</Text>
          </div>
          <IconChevronRight size={18} />
        </Group>
      </Paper>
    </UnstyledButton>
  );
}

export function VariantA({ ctx }: { ctx: 'letter' | 'version' }) {
  const [entered, setEntered] = useState(false);
  const [seed, setSeed] = useState<string | null>(null);
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);

  if (entered) {
    return (
      <LetterForm
        mode="create"
        prototypeSeedContent={seed}
        prototypeSettingsSlot={
          state.phase === 'done' && state.file.verdict !== 'red' ? (
            <VerdictBanner file={state.file} onDismiss={reset} />
          ) : null
        }
      />
    );
  }

  return (
    <Stack gap="xl" maw={720} mx="auto" pt="xl">
      <div>
        <Title order={1} mb="xs">
          {ctx === 'version' ? 'New version' : 'Create New Letter'}
        </Title>
        <Text c="dimmed" size="sm">How do you want to start?</Text>
      </div>

      {state.phase === 'parsing' && (
        <Paper withBorder p="lg"><ParsingIndicator file={state.file} /></Paper>
      )}

      {state.phase === 'done' && (
        <Stack gap="md">
          <VerdictBanner file={state.file} onDismiss={reset} />
          <Group justify="flex-end">
            {state.file.verdict === 'red' ? (
              <Button onClick={openPicker}>Choose another file</Button>
            ) : (
              <Button onClick={() => setEntered(true)}>Open the editor</Button>
            )}
          </Group>
        </Stack>
      )}

      {(state.phase === 'idle' || state.phase === 'picking' || state.phase === 'interrupt') && (
        <Stack gap="md">
          <ChoiceRow
            icon={<IconPencil size={28} />}
            title="Start blank"
            description="Write the letter from scratch in the editor."
            onClick={() => setEntered(true)}
          />
          <ChoiceRow
            icon={<IconUpload size={28} />}
            title="Upload a file"
            description="Bring in an existing Word document or PDF. Placeholders become smart tags."
            onClick={openPicker}
          />
          <ChoiceRow
            icon={<IconHistory size={28} />}
            title="Start from a previous version"
            description={
              ctx === 'version'
                ? 'Copy the last published version into this draft and edit from there.'
                : 'Not available — this letter has no versions yet.'
            }
            disabled={ctx !== 'version'}
            onClick={() => { setSeed('<p>[Seeded from v3 — prototype stub]</p>'); setEntered(true); }}
          />
          {/*
            No Cancel button — ruled 2026-08-06. This is the *base* screen for the
            new-letter / new-version route, not a step inside a flow, so there is
            nothing to cancel back to. The app shell already provides the way out:
            breadcrumbs (Letter Library is linkable) plus the nav, on every page.
          */}
        </Stack>
      )}

      <FilePickerModal opened={state.phase === 'picking'} onClose={reset} onPick={pick} />
      <InterruptModal
        file={state.phase === 'interrupt' ? state.file : null}
        onImportAnyway={() => state.phase === 'interrupt' && parse(state.file)}
        onCancel={reset}
      />
    </Stack>
  );
}
