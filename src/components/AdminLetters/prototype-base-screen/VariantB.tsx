'use client';

/**
 * PROTOTYPE ONLY (#33) — Variant B: a screen for a new letter, a menu for a new version.
 *
 * #28's "a revision lands straight in Write with zero pre-steps" taken literally.
 * The new-letter case keeps #21's preceding screen (with the settings block).
 * The new-version case gets NO screen at all: the New version button drops a
 * menu — Seed from v3 (latest) / Seed from another version… / Upload a file /
 * Start blank — and every path lands directly in the editor.
 *
 * What this variant is for: answering #33's real question — "if a new version
 * asks nothing beyond the source, is it a screen at all or a menu?" — by making
 * the fork structural rather than a difference of contents.
 */

import { useState } from 'react';
import {
  Badge,
  Button,
  Divider,
  Group,
  Menu,
  Modal,
  Paper,
  Radio,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  IconChevronDown,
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

export const NAME = 'Screen for a letter, menu for a version';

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

/**
 * The new-version half: no screen. This is what the admin would actually see —
 * the letter's own page, with the menu hanging off the New version button.
 */
function VersionMenu() {
  const { entered, setEntered, seed, setSeed } = useBaseScreen();
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);
  const [pickerOpen, setPickerOpen] = useState(false);

  if (entered) {
    return <LetterForm mode="create" prototypeSeedContent={seed} />;
  }

  const seedFrom = (versionId: string) => {
    setSeed(seedHtml(versionId));
    setEntered(true);
  };

  return (
    <Stack gap="xl" maw={820} mx="auto" pt="xl" pb={80}>
      {/* Standing in for the letter page the New version button lives on. */}
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={1} mb="xs">{FAKE_LETTER_TITLE}</Title>
          <Group gap="xs">
            {FAKE_VERSIONS.map((version) => (
              <Badge key={version.id} variant="light">
                {version.label} · {version.successRate}%
              </Badge>
            ))}
          </Group>
        </div>

        <Menu position="bottom-end" width={320}>
          <Menu.Target>
            <Button rightSection={<IconChevronDown size={16} />}>New version</Button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Start this version from</Menu.Label>
            <Menu.Item
              leftSection={<IconHistory size={16} />}
              onClick={() => seedFrom(LATEST_VERSION.id)}
            >
              <Text size="sm">{LATEST_VERSION.label} — latest</Text>
              <Text size="xs" c="dimmed">
                {LATEST_VERSION.successRate}% success · {LATEST_VERSION.usageCount} uses
              </Text>
            </Menu.Item>
            <Menu.Item leftSection={<IconHistory size={16} />} onClick={() => setPickerOpen(true)}>
              Another published version…
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item leftSection={<IconUpload size={16} />} onClick={openPicker}>
              Upload a file
            </Menu.Item>
            <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => setEntered(true)}>
              Start blank
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>

      <Paper withBorder p="lg">
        <Text size="sm" c="dimmed">
          Stand-in for the rest of the letter page. The point of this variant is that the new
          version never gets a screen of its own — the menu is the whole decision, and the next
          thing you see is the editor.
        </Text>
      </Paper>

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

      {/* #23: any published version, not latest-only. Behind one more click here. */}
      <Modal opened={pickerOpen} onClose={() => setPickerOpen(false)} title="Start from which version?" centered>
        <Stack gap="md">
          <Radio.Group defaultValue={LATEST_VERSION.id} onChange={(v) => { setPickerOpen(false); seedFrom(v); }}>
            <Stack gap="xs">
              {FAKE_VERSIONS.map((version) => (
                <Radio
                  key={version.id}
                  value={version.id}
                  label={
                    <Text size="sm">
                      {version.label}
                      <Text component="span" c="dimmed"> — {version.successRate}% success · {version.usageCount} uses · {version.publishedAt}</Text>
                    </Text>
                  }
                />
              ))}
            </Stack>
          </Radio.Group>
        </Stack>
      </Modal>

      <FilePickerModal opened={state.phase === 'picking'} onClose={reset} onPick={pick} />
      <InterruptModal
        file={state.phase === 'interrupt' ? state.file : null}
        onImportAnyway={() => state.phase === 'interrupt' && parse(state.file)}
        onCancel={reset}
      />
    </Stack>
  );
}

/** The new-letter half: #21's preceding screen, now carrying the settings block. */
function LetterScreen() {
  const { entered, setEntered, seed, setSeed, settings, setSettings } = useBaseScreen();
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);
  const canEnter = settingsComplete(settings);

  if (entered) {
    return <LetterForm mode="create" prototypeSeedContent={seed} prototypeSeedSettings={settings} />;
  }

  return (
    <Stack gap="xl" maw={720} mx="auto" pt="xl" pb={80}>
      <div>
        <Title order={1} mb="xs">Create New Letter</Title>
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
            {/* No third row at all — a brand-new letter has no versions to seed from. */}
          </Stack>

          <Divider label="What is this letter for?" labelPosition="center" />
          <SettingsFields value={settings} onChange={setSettings} />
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

export function VariantB({ ctx }: { ctx: 'letter' | 'version' }) {
  return ctx === 'version' ? <VersionMenu /> : <LetterScreen />;
}
