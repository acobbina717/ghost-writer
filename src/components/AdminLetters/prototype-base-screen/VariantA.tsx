'use client';

/**
 * PROTOTYPE ONLY (#33) — Variant A: two symmetric screens, settings appended.
 *
 * Both cases get the same preceding screen (#21's winner). They differ by
 * subtraction only: the new-version screen enables the third source row with a
 * version picker and simply *omits* the settings block, because #28 ruled a
 * revision inherits title, dispute types and CRAs from the letter.
 *
 * What this variant is for: seeing whether an absence reads as coherence or as
 * a broken screen, and whether four settings fields under three source rows is
 * the crowding #33 warned about.
 */

import {
  Badge,
  Button,
  Divider,
  Group,
  Paper,
  Radio,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronRight, IconHistory, IconPencil, IconUpload } from '@tabler/icons-react';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
import {
  FilePickerModal,
  InterruptModal,
  ParsingIndicator,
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
import { useState } from 'react';

export const NAME = 'Symmetric screens, settings appended';

function ChoiceRow({
  icon,
  title,
  description,
  onClick,
  disabled,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick?: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Paper withBorder p="lg" style={{ opacity: disabled ? 0.45 : 1 }}>
      <UnstyledButton onClick={disabled ? undefined : onClick} w="100%">
        <Group wrap="nowrap" gap="lg">
          <div style={{ color: 'var(--text-muted)' }}>{icon}</div>
          <div style={{ flex: 1 }}>
            <Text fw={700}>{title}</Text>
            <Text size="sm" c="dimmed">{description}</Text>
          </div>
          <IconChevronRight size={18} />
        </Group>
      </UnstyledButton>
      {children}
    </Paper>
  );
}

export function VariantA({ ctx }: { ctx: 'letter' | 'version' }) {
  const { entered, setEntered, seed, setSeed, settings, setSettings } = useBaseScreen();
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);
  const [pickedVersion, setPickedVersion] = useState(LATEST_VERSION.id);

  const isVersion = ctx === 'version';
  // New letter: settings gate entry, because Save draft hard-fails without them.
  // New version: nothing to gate on — everything is inherited.
  const canEnter = isVersion || settingsComplete(settings);

  if (entered) {
    return (
      <LetterForm
        mode="create"
        prototypeSeedContent={seed}
        prototypeSeedSettings={isVersion ? undefined : settings}
      />
    );
  }

  return (
    <Stack gap="xl" maw={720} mx="auto" pt="xl" pb={80}>
      <div>
        <Title order={1} mb="xs">{isVersion ? 'New version' : 'Create New Letter'}</Title>
        {isVersion ? (
          <Group gap="xs">
            <Text c="dimmed" size="sm">Superseding</Text>
            <Badge variant="light">{FAKE_LETTER_TITLE}</Badge>
            <Text c="dimmed" size="sm">· latest is {LATEST_VERSION.label}</Text>
          </Group>
        ) : (
          <Text c="dimmed" size="sm">How do you want to start?</Text>
        )}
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
              <Button disabled={!canEnter} onClick={() => setEntered(true)}>Open the editor</Button>
            )}
          </Group>
        </Stack>
      )}

      {(state.phase === 'idle' || state.phase === 'picking' || state.phase === 'interrupt') && (
        <>
          <Stack gap="md">
            <ChoiceRow
              icon={<IconPencil size={28} />}
              title="Start blank"
              description="Write the letter from scratch in the editor."
              disabled={!canEnter}
              onClick={() => setEntered(true)}
            />
            <ChoiceRow
              icon={<IconUpload size={28} />}
              title="Upload a file"
              description="Bring in an existing Word document or PDF. Placeholders become smart tags."
              disabled={!canEnter}
              onClick={openPicker}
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
              onClick={
                isVersion
                  ? () => { setSeed(seedHtml(pickedVersion)); setEntered(true); }
                  : undefined
              }
            >
              {/* #23: any published version, defaulting to latest — not latest-only. */}
              {isVersion && (
                <Radio.Group value={pickedVersion} onChange={setPickedVersion} mt="md">
                  <Stack gap="xs" pl={56}>
                    {FAKE_VERSIONS.map((version) => (
                      <Radio
                        key={version.id}
                        value={version.id}
                        label={
                          <Text size="sm">
                            {version.label}
                            <Text component="span" c="dimmed"> — {version.successRate}% success · {version.usageCount} uses · {version.publishedAt}</Text>
                            {version.id === LATEST_VERSION.id && <Text component="span" c="dimmed"> · latest</Text>}
                          </Text>
                        }
                      />
                    ))}
                  </Stack>
                </Radio.Group>
              )}
            </ChoiceRow>
          </Stack>

          {/* The asymmetry, made visible: this whole block is absent on a new version. */}
          {!isVersion && (
            <>
              <Divider label="What is this letter for?" labelPosition="center" />
              <SettingsFields value={settings} onChange={setSettings} />
              {!canEnter && (
                <Text size="xs" c="dimmed">
                  Title, at least one dispute type and at least one CRA are required before the
                  editor opens — Save draft refuses without them, and the tags rail is empty
                  until dispute types are set.
                </Text>
              )}
            </>
          )}
        </>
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
