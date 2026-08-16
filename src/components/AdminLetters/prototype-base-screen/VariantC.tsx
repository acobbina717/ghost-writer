'use client';

/**
 * PROTOTYPE ONLY (#33) — Variant C: one screen, two beats.
 *
 * A single component for both cases. The settings fields do not exist until a
 * source is chosen; then they *replace* the source rows in the same frame,
 * rather than sitting under them. So the screen is never crowded — it is one
 * question at a time, twice.
 *
 * The asymmetry #28 ruled becomes emergent rather than designed: a new version
 * has no second beat, so choosing a source completes the screen and falls
 * straight through to Write — "zero pre-steps" without a separate shape. And on
 * the Upload path the fields fill the parse wait instead of a spinner, which is
 * exactly what #28 described.
 *
 * What this variant is for: testing whether one screen can carry the fork, so
 * there is one thing to build and maintain rather than two.
 */

import { useState } from 'react';
import {
  Badge,
  Button,
  Group,
  Paper,
  Progress,
  Radio,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconChevronRight,
  IconHistory,
  IconPencil,
  IconUpload,
} from '@tabler/icons-react';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
import {
  FilePickerModal,
  InterruptModal,
  VerdictBanner,
  useFakeImport,
} from '../prototype-source-chooser/import-stub';
import {
  FAKE_LETTER_TITLE,
  FAKE_VERSIONS,
  LATEST_VERSION,
  SettingsFields,
  seedHtml,
  settingsComplete,
  useBaseScreen,
} from './settings-stub';

export const NAME = 'One screen, two beats';

type Source = 'blank' | 'upload' | 'version';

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

export function VariantC({ ctx }: { ctx: 'letter' | 'version' }) {
  const { entered, setEntered, seed, setSeed, settings, setSettings } = useBaseScreen();
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);
  const [chosenSource, setSource] = useState<Source | null>(null);
  const [pickedVersion, setPickedVersion] = useState(LATEST_VERSION.id);

  const isVersion = ctx === 'version';

  // Beat two exists only for a new letter. A new version has nothing to ask, so
  // picking a source is the whole screen — it falls through on its own.
  const choose = (next: Source) => {
    if (isVersion) {
      if (next === 'upload') { openPicker(); return; }
      if (next === 'version') setSeed(seedHtml(pickedVersion));
      setEntered(true);
      return;
    }
    setSource(next);
    if (next === 'upload') openPicker();
  };

  // Upload path: the parse finishes while the settings are being filled in, so
  // there is no spinner to sit through. Entry still waits on the fields.
  const parseDone = state.phase === 'done';
  const parseFailed = state.phase === 'done' && state.file.verdict === 'red';
  // A red verdict persists nothing (#30), so beat two never opens — derived, not
  // an effect, so there is no cascading render to undo.
  const source = parseFailed ? null : chosenSource;

  if (entered) {
    return (
      <LetterForm
        mode="create"
        prototypeSeedContent={seed}
        prototypeSeedSettings={isVersion ? undefined : settings}
      />
    );
  }

  const canEnter = settingsComplete(settings) && (source !== 'upload' || parseDone);

  return (
    <Stack gap="xl" maw={720} mx="auto" pt="xl" pb={80}>
      <div>
        <Title order={1} mb="xs">{isVersion ? 'New version' : 'Create New Letter'}</Title>
        {isVersion ? (
          <Group gap="xs">
            <Text c="dimmed" size="sm">Superseding</Text>
            <Badge variant="light">{FAKE_LETTER_TITLE}</Badge>
          </Group>
        ) : (
          <Text c="dimmed" size="sm">
            {source ? 'Now — what is this letter for?' : 'How do you want to start?'}
          </Text>
        )}
      </div>

      {/* A new version uploading a file has no beat two — verdict, then straight in. */}
      {isVersion && state.phase === 'done' && (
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

      {/* Beat one — the source. */}
      {!source && !(isVersion && state.phase === 'done') && (
        <Stack gap="md">
          <ChoiceRow
            icon={<IconPencil size={28} />}
            title="Start blank"
            description="Write the letter from scratch in the editor."
            onClick={() => choose('blank')}
          />
          <ChoiceRow
            icon={<IconUpload size={28} />}
            title="Upload a file"
            description="Bring in an existing Word document or PDF. Placeholders become smart tags."
            onClick={() => choose('upload')}
          />
          <ChoiceRow
            icon={<IconHistory size={28} />}
            title="Start from a previous version"
            description={
              isVersion
                ? 'Copy a published version into this draft and edit from there.'
                : 'Not available — this letter has no versions yet.'
            }
            disabled={!isVersion}
            onClick={() => choose('version')}
          />
          {isVersion && (
            <Radio.Group value={pickedVersion} onChange={setPickedVersion}>
              <Stack gap="xs" pl="md">
                {FAKE_VERSIONS.map((version) => (
                  <Radio
                    key={version.id}
                    value={version.id}
                    label={
                      <Text size="sm">
                        {version.label}
                        <Text component="span" c="dimmed"> — {version.successRate}% success · {version.usageCount} uses</Text>
                      </Text>
                    }
                  />
                ))}
              </Stack>
            </Radio.Group>
          )}
        </Stack>
      )}

      {/* Beat two — the settings, in place of the rows, never alongside them. */}
      {source && !isVersion && (
        <Stack gap="lg">
          <Paper withBorder p="sm">
            <Group justify="space-between" wrap="nowrap">
              <Group gap="sm">
                {source === 'blank' && <IconPencil size={18} />}
                {source === 'upload' && <IconUpload size={18} />}
                <Text size="sm">
                  {source === 'blank' && 'Starting blank'}
                  {source === 'upload' && (parseDone ? 'File read' : 'Reading your file…')}
                </Text>
              </Group>
              <Button
                size="compact-xs"
                variant="subtle"
                leftSection={<IconArrowLeft size={14} />}
                onClick={() => { setSource(null); reset(); setSeed(null); }}
              >
                Change
              </Button>
            </Group>
            {source === 'upload' && !parseDone && (
              <Progress value={100} animated mt="sm" size="xs" />
            )}
          </Paper>

          {state.phase === 'done' && <VerdictBanner file={state.file} onDismiss={reset} />}

          <SettingsFields value={settings} onChange={setSettings} layout="stacked" />

          <Group justify="flex-end">
            <Button disabled={!canEnter} onClick={() => setEntered(true)}>
              {source === 'upload' && !parseDone ? 'Waiting for the file…' : 'Open the editor'}
            </Button>
          </Group>
        </Stack>
      )}

      <FilePickerModal opened={state.phase === 'picking'} onClose={reset} onPick={pick} />
      <InterruptModal
        file={state.phase === 'interrupt' ? state.file : null}
        onImportAnyway={() => state.phase === 'interrupt' && parse(state.file)}
        onCancel={() => { reset(); setSource(null); }}
      />
    </Stack>
  );
}
