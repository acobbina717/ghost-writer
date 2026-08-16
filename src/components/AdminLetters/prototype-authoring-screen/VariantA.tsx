'use client';

/**
 * PROTOTYPE ONLY (#28) — VARIANT A — "The Desk"
 *
 * Answer: ONE screen, and everything that is not the letter moves to the edges.
 *  - Letter Settings  → right drawer, with a read-only chip summary always visible.
 *  - Live preview     → NOT permanent. A Write / Split / Preview control; default Write.
 *  - Smart tags       → ONE shape at every width: a slim icon rail that hover-expands.
 *                       The three-breakpoint behaviour is deleted.
 *  - Nine actions     → two primary (Save draft, Publish) + one overflow menu.
 *  - Import review    → banner under the bar, correction UI docked at the bottom.
 *
 * The bet: the letter is the work, so the letter gets the whole width by default
 * and every other surface is summoned.
 */

import { useState } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Drawer,
  Group,
  Menu,
  Paper,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconAdjustments,
  IconArrowLeft,
  IconCheckbox,
  IconDeviceFloppy,
  IconDots,
  IconEdit,
  IconEye,
  IconFlask,
  IconGitCompare,
  IconLayoutColumns,
  IconUpload,
} from '@tabler/icons-react';
import type { Editor } from '@tiptap/react';
import { SmartTagsSidebar } from '@/components/TiptapEditor';
import { LAYOUT, FW } from '@/theme/ghost-theme';
import {
  CorrectionDock,
  ImportBanner,
  LetterPaper,
  PreviewPane,
  SettingsFields,
  SettingsSummary,
  PublishAckModal,
  VersionBadges,
  stub,
  type Settings,
} from './shared';

export const NAME = 'The Desk — one screen, chrome at the edges';

export function VariantA({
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
  const [view, setView] = useState('write');
  const [settingsOpen, { open: openSettings, close: closeSettings }] = useDisclosure(false);
  const [publishOpen, { open: openPublish, close: closePublish }] = useDisclosure(false);
  const [reviewing, setReviewing] = useState(false);
  const [railHover, setRailHover] = useState(false);

  const showEditor = view !== 'preview';
  const showPreview = view !== 'write';

  return (
    <Stack gap="sm" h="calc(100vh - 120px)">
      {/* ---- one slim bar: identity, summary, two primaries, overflow ---- */}
      <Group justify="space-between" wrap="nowrap" gap="md">
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
          <ActionIcon variant="subtle" color="gray" onClick={() => stub('Cancel')} aria-label="Back">
            <IconArrowLeft size={17} />
          </ActionIcon>
          <TextInput
            variant="unstyled"
            value={settings.title}
            onChange={(e) => onSettingsChange({ ...settings, title: e.target.value })}
            styles={{ input: { fontSize: 20, fontWeight: FW.HEADING, minWidth: 320 } }}
          />
          <SettingsSummary settings={settings} />
          <Tooltip label="Letter settings" withArrow>
            <ActionIcon variant="subtle" color="gray" onClick={openSettings} aria-label="Settings">
              <IconAdjustments size={17} />
            </ActionIcon>
          </Tooltip>
        </Group>

        <Group gap="xs" wrap="nowrap">
          <SegmentedControl
            size="xs"
            value={view}
            onChange={setView}
            data={[
              { value: 'write', label: <Tooltip label="Write" withArrow><IconEdit size={15} /></Tooltip> },
              { value: 'split', label: <Tooltip label="Split" withArrow><IconLayoutColumns size={15} /></Tooltip> },
              { value: 'preview', label: <Tooltip label="Preview" withArrow><IconEye size={15} /></Tooltip> },
            ]}
          />
          <Button variant="light" size="sm" leftSection={<IconDeviceFloppy size={15} />} onClick={() => stub('Save Draft')}>
            Save draft
          </Button>
          <Button size="sm" leftSection={<IconUpload size={15} />} onClick={openPublish}>
            Publish
          </Button>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="light" size="lg" aria-label="More actions">
                <IconDots size={17} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>This draft</Menu.Label>
              <Menu.Item leftSection={<IconFlask size={15} />} onClick={() => stub('Test Generation')}>
                Test generation
              </Menu.Item>
              <Menu.Item leftSection={<IconCheckbox size={15} />} onClick={() => stub('Insert Checkbox')}>
                Insert checkbox
              </Menu.Item>
              <Menu.Item leftSection={<IconUpload size={15} />} onClick={() => stub('Re-import Source')}>
                Re-import source…
              </Menu.Item>
              <Menu.Divider />
              <Menu.Label>Versions</Menu.Label>
              <Menu.Item leftSection={<IconEdit size={15} />} onClick={() => stub('Create New Version')}>
                Create new version
              </Menu.Item>
              <Menu.Item leftSection={<IconGitCompare size={15} />} onClick={() => stub('Compare Versions')}>
                Compare versions
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item color="red" onClick={() => stub('Cancel')}>Discard and leave</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      <ImportBanner onReviewNext={() => setReviewing(true)} />

      {/* ---- the desk ---- */}
      <Group gap="md" align="stretch" wrap="nowrap" style={{ flex: 1, minHeight: 0 }}>
        {/* one rail shape at every width — hover expands it, nothing re-flows */}
        {showEditor && (
          <Box
            onMouseEnter={() => setRailHover(true)}
            onMouseLeave={() => setRailHover(false)}
            style={{
              width: railHover ? LAYOUT.GUTTER_WIDE : LAYOUT.GUTTER_MEDIUM,
              flexShrink: 0,
              transition: 'width 140ms ease',
              overflow: 'hidden',
            }}
          >
            <Paper withBorder p={4} radius="sm" h="100%">
              <ScrollArea h="100%" type="auto">
                <SmartTagsSidebar
                  editor={editor}
                  disputeTypes={settings.disputeTypes}
                  displayMode={railHover ? 'full' : 'iconOnly'}
                />
              </ScrollArea>
            </Paper>
          </Box>
        )}

        {showEditor && (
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
        )}

        {showPreview && (
          <Box style={{ flex: view === 'preview' ? 1 : 0.8, minWidth: 0 }}>
            <PreviewPane content={content} disputeTypes={settings.disputeTypes} />
          </Box>
        )}
      </Group>

      {reviewing && (
        <Box style={{ position: 'sticky', bottom: 0 }}>
          <CorrectionDock onDismiss={() => setReviewing(false)} />
        </Box>
      )}

      <Drawer opened={settingsOpen} onClose={closeSettings} position="right" title="Letter settings" size="md">
        <Stack gap="lg">
          <SettingsFields settings={settings} onChange={onSettingsChange} />
          <Box>
            <Text fw={FW.HEADING} size="sm" mb="xs">Published versions</Text>
            <VersionBadges vertical />
          </Box>
        </Stack>
      </Drawer>

      <PublishAckModal opened={publishOpen} onClose={closePublish} />
    </Stack>
  );
}
