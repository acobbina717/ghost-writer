'use client';

/**
 * PROTOTYPE ONLY (#28) — VARIANT B — "The Sequence"
 *
 * Answer: authoring is NOT one screen. It is four surfaces in order —
 * Setup → Write → Review → Publish — each getting the full width.
 *  - Letter Settings  → its own step. Never competes with the letter.
 *  - Live preview     → its own step (Review), where comparing against the
 *                       source is the actual job. Absent while writing.
 *  - Smart tags       → rail on Write only, one shape, no breakpoints.
 *  - Nine actions     → gone. Each step has ONE primary action; version work
 *                       (compare, revise, new version) lives on Publish.
 *  - Import review    → IS the Review step, rather than a banner over the editor.
 *
 * The bet: the admin's unease is that one screen is doing four jobs, and the
 * fix is to stop pretending they are simultaneous.
 */

import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Grid,
  Group,
  Paper,
  Radio,
  ScrollArea,
  Stack,
  Stepper,
  Text,
  Textarea,
  Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconArrowRight,
  IconCheckbox,
  IconFlask,
  IconGitCompare,
  IconUpload,
} from '@tabler/icons-react';
import type { Editor } from '@tiptap/react';
import { SmartTagsSidebar } from '@/components/TiptapEditor';
import { LAYOUT, FW } from '@/theme/ghost-theme';
import { FIXTURE_IMPORT, FIXTURE_NEEDS_TAG, FIXTURE_MAPPED } from './fixture';
import {
  LetterPaper,
  PreviewPane,
  SettingsFields,
  VersionBadges,
  stub,
  type Settings,
} from './shared';

export const NAME = 'The Sequence — four surfaces, one job each';

const STEPS = ['Setup', 'Write', 'Review', 'Publish'];

export function VariantB({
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
  const [step, setStep] = useState(1);
  const [act, setAct] = useState('version');
  const [note, setNote] = useState('');

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <Stack gap="md" h="calc(100vh - 120px)">
      <Group justify="space-between" align="center" wrap="nowrap">
        <Text fw={FW.HEADING} size="lg" style={{ whiteSpace: 'nowrap' }}>{settings.title}</Text>
        <Stepper active={step} onStepClick={setStep} size="xs" style={{ flex: 1, maxWidth: 620 }}>
          {STEPS.map((s) => <Stepper.Step key={s} label={s} />)}
        </Stepper>
        <Group gap="xs" wrap="nowrap">
          {step > 0 && (
            <Button variant="subtle" size="sm" leftSection={<IconArrowLeft size={15} />} onClick={back}>
              Back
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button size="sm" rightSection={<IconArrowRight size={15} />} onClick={next}>
              {['Start writing', 'Review import', 'Go to publish'][step]}
            </Button>
          ) : (
            <Button size="sm" disabled={!note.trim()} onClick={() => stub('Publish version')}>
              Publish version
            </Button>
          )}
        </Group>
      </Group>

      <Box style={{ flex: 1, minHeight: 0 }}>
        {/* ---------------- 0 · Setup ---------------- */}
        {step === 0 && (
          <ScrollArea h="100%" type="auto">
            <Paper withBorder p="xl" maw={720} mx="auto">
              <Text fw={FW.HEADING} size="lg" mb={4}>What is this letter for?</Text>
              <Text size="sm" c="dimmed" mb="lg">
                Configuration only. Nothing here is the letter — you write that next.
              </Text>
              <SettingsFields settings={settings} onChange={onSettingsChange} />
            </Paper>
          </ScrollArea>
        )}

        {/* ---------------- 1 · Write ---------------- */}
        {step === 1 && (
          <Group gap="md" align="stretch" wrap="nowrap" h="100%">
            <Box style={{ width: LAYOUT.GUTTER_WIDE, flexShrink: 0 }}>
              <Paper withBorder p={4} radius="sm" h="100%">
                <ScrollArea h="100%" type="auto">
                  <SmartTagsSidebar editor={editor} disputeTypes={settings.disputeTypes} displayMode="full" />
                  <Button
                    fullWidth
                    mt="xs"
                    size="compact-sm"
                    variant="light"
                    leftSection={<IconCheckbox size={14} />}
                    onClick={() => stub('Insert Checkbox')}
                  >
                    Checkbox
                  </Button>
                  <Button
                    fullWidth
                    mt={4}
                    size="compact-sm"
                    variant="subtle"
                    leftSection={<IconFlask size={14} />}
                    onClick={() => stub('Test Generation')}
                  >
                    Test tags
                  </Button>
                </ScrollArea>
              </Paper>
            </Box>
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
          </Group>
        )}

        {/* ---------------- 2 · Review ---------------- */}
        {step === 2 && (
          <Grid h="100%" gap="md">
            <Grid.Col span={5} h="100%">
              <ScrollArea h="100%" type="auto">
                <Stack gap="md">
                  <Paper withBorder p="md" bg="yellow.0">
                    <Group gap="xs" mb={6}>
                      <IconAlertTriangle size={16} color="var(--mantine-color-yellow-7)" />
                      <Text fw={FW.HEADING} size="sm">Imported from {FIXTURE_IMPORT.sourceName}</Text>
                    </Group>
                    <Text size="sm">
                      {FIXTURE_IMPORT.markersFound} markers found — {FIXTURE_IMPORT.mapped} mapped,{' '}
                      {FIXTURE_IMPORT.needsTag} need a decision, {FIXTURE_IMPORT.leftAsIs} left as-is.
                    </Text>
                    {FIXTURE_IMPORT.warnings.map((w) => (
                      <Text key={w.page} size="xs" c="yellow.8" mt={4}>p.{w.page} — {w.text}</Text>
                    ))}
                  </Paper>

                  <Box>
                    <Text fw={FW.HEADING} size="sm" mb="xs">Need a decision ({FIXTURE_IMPORT.needsTag})</Text>
                    <Stack gap="xs">
                      {FIXTURE_NEEDS_TAG.map((m) => (
                        <Paper key={m.marker} withBorder p="xs">
                          <Group justify="space-between" wrap="nowrap">
                            <Box>
                              <Text size="sm" ff="monospace">{m.marker}</Text>
                              <Text size="xs" c="dimmed">{m.reason}</Text>
                            </Box>
                            <Group gap={4}>
                              <Button size="compact-xs" variant="light" onClick={() => stub('Map marker')}>Map</Button>
                              <Button size="compact-xs" variant="subtle" onClick={() => stub('Leave as-is')}>Leave</Button>
                            </Group>
                          </Group>
                        </Paper>
                      ))}
                    </Stack>
                  </Box>

                  <Box>
                    <Text fw={FW.HEADING} size="sm" mb="xs">Mapped ({FIXTURE_IMPORT.mapped})</Text>
                    <Stack gap={2}>
                      {FIXTURE_MAPPED.map((m) => (
                        <Group key={m.marker} gap="xs">
                          <Text size="xs" c="dimmed" ff="monospace">{m.marker}</Text>
                          <Text size="xs" c="dimmed">→</Text>
                          <Text size="xs" ff="monospace">{m.tag}</Text>
                        </Group>
                      ))}
                    </Stack>
                  </Box>
                </Stack>
              </ScrollArea>
            </Grid.Col>
            <Grid.Col span={7} h="100%">
              <PreviewPane content={content} disputeTypes={settings.disputeTypes} title="HOW IT WILL RENDER" />
            </Grid.Col>
          </Grid>
        )}

        {/* ---------------- 3 · Publish ---------------- */}
        {step === 3 && (
          <ScrollArea h="100%" type="auto">
            <Stack maw={720} mx="auto" gap="lg">
              <Paper withBorder p="xl">
                <Text fw={FW.HEADING} size="lg" mb="md">What kind of change is this?</Text>
                <Radio.Group value={act} onChange={setAct}>
                  <Stack gap="sm">
                    <Radio
                      value="version"
                      label="A new version (v4)"
                      description="Gets its own row in the specialist's picker and its own success rate from zero."
                    />
                    <Radio
                      value="revision"
                      label="A revision of v3 (v3.1)"
                      description="Replaces v3's row and folds into v3's rate pool. The old bytes stay frozen."
                    />
                  </Stack>
                </Radio.Group>
              </Paper>

              <Paper withBorder p="xl">
                <Textarea
                  label="Change note"
                  description="Required for both acts — a revision replaces its row silently, so the note is its only trace."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  minRows={3}
                  autosize
                  required
                />
              </Paper>

              {FIXTURE_IMPORT.verdict === 'amber' && (
                <Paper withBorder p="md" bg="yellow.0">
                  <Group gap="xs" mb={4}>
                    <IconAlertTriangle size={16} color="var(--mantine-color-yellow-7)" />
                    <Text fw={FW.HEADING} size="sm">Acknowledge the import warnings before publishing</Text>
                  </Group>
                  {FIXTURE_IMPORT.warnings.map((w) => (
                    <Text key={w.page} size="xs" c="yellow.8">p.{w.page} — {w.text}</Text>
                  ))}
                </Paper>
              )}

              <Paper withBorder p="xl">
                <Group justify="space-between" mb="md">
                  <Text fw={FW.HEADING} size="sm">Published versions</Text>
                  <Group gap="xs">
                    <Tooltip label="Needs two published versions" withArrow>
                      <Button size="compact-xs" variant="subtle" leftSection={<IconGitCompare size={14} />} onClick={() => stub('Compare Versions')}>
                        Compare
                      </Button>
                    </Tooltip>
                    <Button size="compact-xs" variant="subtle" leftSection={<IconUpload size={14} />} onClick={() => stub('Re-import Source')}>
                      Re-import
                    </Button>
                  </Group>
                </Group>
                <VersionBadges vertical />
                <Badge mt="md" variant="light" color="gray" size="sm">
                  Recommended channel: {settings.recommendedChannel}
                </Badge>
              </Paper>
            </Stack>
          </ScrollArea>
        )}
      </Box>
    </Stack>
  );
}
