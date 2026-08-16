'use client';

/**
 * PROTOTYPE ONLY (#28) — VARIANT C — "The Inspector"
 *
 * Answer: ONE screen with a permanent right column — but that column is NOT the
 * preview. It is a contextual inspector that swaps by what you are doing.
 *  - Letter Settings  → an inspector tab. Stays on the screen; no drawer, no step.
 *  - Live preview     → an inspector tab. It gets the rail only when selected,
 *                       so it stops costing 5 of 12 columns permanently.
 *  - Smart tags       → the gutter is DELETED. Tags are an inspector tab, so the
 *                       three-breakpoint behaviour has nothing left to do.
 *  - Nine actions     → two in the bar (Save draft, Publish); the rest belong to
 *                       whichever tab owns them (compare/revise → Versions,
 *                       test → Tags, re-import → Import).
 *  - Import review    → a one-line status strip whose control opens the Import tab.
 *
 * The bet: the screen only ever has two zones, and the second one is whatever
 * you asked for — so nothing is hidden and nothing is permanently in the way.
 */

import { useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Paper,
  ScrollArea,
  Stack,
  Tabs,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCheckbox,
  IconDeviceFloppy,
  IconEye,
  IconFileImport,
  IconFlask,
  IconGitCompare,
  IconSettings,
  IconStack2,
  IconTags,
  IconUpload,
} from '@tabler/icons-react';
import type { Editor } from '@tiptap/react';
import { SmartTagsSidebar } from '@/components/TiptapEditor';
import { FW } from '@/theme/ghost-theme';
import { FIXTURE_IMPORT, FIXTURE_MAPPED, FIXTURE_NEEDS_TAG } from './fixture';
import {
  LetterPaper,
  PreviewPane,
  PublishAckModal,
  SettingsFields,
  VersionBadges,
  stub,
  type Settings,
} from './shared';

export const NAME = 'The Inspector — one screen, one contextual rail';

const RAIL_WIDTH = 360;

export function VariantC({
  content,
  onContentChange,
  settings,
  onSettingsChange,
  editor,
  onEditorReady,
}: {
  content: string;
  onContentChange: (html: string) => void;
  settings: Settings;
  onSettingsChange: (s: Settings) => void;
  editor: Editor | null;
  onEditorReady: (e: Editor | null) => void;
}) {
  const [tab, setTab] = useState<string | null>('tags');
  const [publishOpen, { open: openPublish, close: closePublish }] = useDisclosure(false);

  return (
    <Stack gap="sm" h="calc(100vh - 120px)">
      {/* ---- bar: identity + exactly two actions ---- */}
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
          <ActionIcon variant="subtle" color="gray" onClick={() => stub('Cancel')} aria-label="Back">
            <IconArrowLeft size={17} />
          </ActionIcon>
          <TextInput
            variant="unstyled"
            value={settings.title}
            onChange={(e) => onSettingsChange({ ...settings, title: e.target.value })}
            styles={{ input: { fontSize: 20, fontWeight: FW.HEADING, minWidth: 360 } }}
          />
          <Badge variant="light" color="gray" size="sm">draft · v4</Badge>
        </Group>
        <Group gap="xs" wrap="nowrap">
          <Button variant="light" size="sm" leftSection={<IconDeviceFloppy size={15} />} onClick={() => stub('Save Draft')}>
            Save draft
          </Button>
          <Button size="sm" leftSection={<IconUpload size={15} />} onClick={openPublish}>
            Publish version
          </Button>
        </Group>
      </Group>

      {/* ---- one-line import status; its control opens the Import tab ---- */}
      <Paper withBorder radius="sm" px="sm" py={6} bg="yellow.0">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap">
            <IconAlertTriangle size={15} color="var(--mantine-color-yellow-7)" />
            <Text size="sm">
              Imported — <strong>{FIXTURE_IMPORT.mapped} mapped</strong>,{' '}
              {FIXTURE_IMPORT.needsTag} need a decision, {FIXTURE_IMPORT.leftAsIs} left as-is,{' '}
              {FIXTURE_IMPORT.warnings.length} fidelity warnings
            </Text>
          </Group>
          <Button size="compact-sm" onClick={() => setTab('import')}>Open review</Button>
        </Group>
      </Paper>

      {/* ---- two zones: the letter, and whatever you asked for ---- */}
      <Group gap="md" align="stretch" wrap="nowrap" style={{ flex: 1, minHeight: 0 }}>
        <ScrollArea style={{ flex: 1, minWidth: 0 }} type="auto" offsetScrollbars>
          <Group justify="center" pb="xl">
            <LetterPaper
              content={content}
              onChange={onContentChange}
              disputeTypes={settings.disputeTypes}
              onEditorReady={onEditorReady}
            />
          </Group>
        </ScrollArea>

        <Tabs
          value={tab}
          onChange={setTab}
          orientation="vertical"
          placement="right"
          variant="pills"
          style={{ flexShrink: 0, minHeight: 0 }}
        >
          <Paper withBorder radius="sm" style={{ width: RAIL_WIDTH, height: '100%', overflow: 'hidden' }}>
            <ScrollArea h="100%" type="auto" p="sm">
              <Tabs.Panel value="tags">
                <Stack gap="sm">
                  <Text fw={FW.HEADING} size="sm">Smart tags</Text>
                  <SmartTagsSidebar editor={editor} disputeTypes={settings.disputeTypes} displayMode="full" />
                  <Button variant="light" size="compact-sm" leftSection={<IconCheckbox size={14} />} onClick={() => stub('Insert Checkbox')}>
                    Insert checkbox
                  </Button>
                  <Button variant="subtle" size="compact-sm" leftSection={<IconFlask size={14} />} onClick={() => stub('Test Generation')}>
                    Test generation
                  </Button>
                </Stack>
              </Tabs.Panel>

              <Tabs.Panel value="settings">
                <Stack gap="sm">
                  <Text fw={FW.HEADING} size="sm">Letter settings</Text>
                  <SettingsFields settings={settings} onChange={onSettingsChange} compact />
                </Stack>
              </Tabs.Panel>

              {/* Concrete height: inside a ScrollArea viewport `h="100%"` resolves
                  to 0 and the preview iframe renders empty. */}
              <Tabs.Panel value="preview" mih={520} h="calc(100vh - 300px)">
                <PreviewPane content={content} disputeTypes={settings.disputeTypes} />
              </Tabs.Panel>

              <Tabs.Panel value="import">
                <Stack gap="sm">
                  <Text fw={FW.HEADING} size="sm">Import review</Text>
                  {FIXTURE_IMPORT.warnings.map((w) => (
                    <Paper key={w.page} withBorder p="xs" bg="yellow.0">
                      <Text size="xs" c="yellow.8">p.{w.page} — {w.text}</Text>
                    </Paper>
                  ))}
                  <Text size="xs" c="dimmed" tt="uppercase" fw={FW.HEADING}>
                    Need a decision ({FIXTURE_IMPORT.needsTag})
                  </Text>
                  {FIXTURE_NEEDS_TAG.map((m) => (
                    <Paper key={m.marker} withBorder p="xs">
                      <Text size="sm" ff="monospace">{m.marker}</Text>
                      <Text size="xs" c="dimmed" mb={6}>{m.reason}</Text>
                      <Group gap={4}>
                        <Button size="compact-xs" variant="light" onClick={() => stub('Map marker')}>Map</Button>
                        <Button size="compact-xs" variant="subtle" onClick={() => stub('Leave as-is')}>Leave</Button>
                      </Group>
                    </Paper>
                  ))}
                  <Text size="xs" c="dimmed" tt="uppercase" fw={FW.HEADING} mt="xs">
                    Mapped ({FIXTURE_IMPORT.mapped})
                  </Text>
                  {FIXTURE_MAPPED.map((m) => (
                    <Group key={m.marker} gap={6} wrap="nowrap">
                      <Text size="xs" c="dimmed" ff="monospace">{m.marker}</Text>
                      <Text size="xs" c="dimmed">→</Text>
                      <Text size="xs" ff="monospace">{m.tag}</Text>
                    </Group>
                  ))}
                  <Button variant="subtle" size="compact-sm" leftSection={<IconFileImport size={14} />} onClick={() => stub('Re-import Source')}>
                    Re-import source…
                  </Button>
                </Stack>
              </Tabs.Panel>

              <Tabs.Panel value="versions">
                <Stack gap="sm">
                  <Text fw={FW.HEADING} size="sm">Versions</Text>
                  <VersionBadges vertical />
                  <Button variant="subtle" size="compact-sm" leftSection={<IconGitCompare size={14} />} onClick={() => stub('Compare Versions')}>
                    Compare versions
                  </Button>
                  <Button variant="subtle" size="compact-sm" onClick={() => stub('Create New Version')}>
                    Create new version
                  </Button>
                </Stack>
              </Tabs.Panel>
            </ScrollArea>
          </Paper>

          <Tabs.List>
            {[
              { v: 'tags', icon: <IconTags size={17} />, label: 'Smart tags' },
              { v: 'settings', icon: <IconSettings size={17} />, label: 'Settings' },
              { v: 'preview', icon: <IconEye size={17} />, label: 'Preview' },
              { v: 'import', icon: <IconFileImport size={17} />, label: 'Import review' },
              { v: 'versions', icon: <IconStack2 size={17} />, label: 'Versions' },
            ].map((t) => (
              <Tooltip key={t.v} label={t.label} withArrow position="left">
                <Tabs.Tab value={t.v} aria-label={t.label}>{t.icon}</Tabs.Tab>
              </Tooltip>
            ))}
          </Tabs.List>
        </Tabs>
      </Group>

      <PublishAckModal opened={publishOpen} onClose={closePublish} />
    </Stack>
  );
}
