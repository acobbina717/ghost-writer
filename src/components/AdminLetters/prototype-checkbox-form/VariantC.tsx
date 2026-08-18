'use client';

/**
 * PROTOTYPE ONLY (#32) — Variant C · "The document is the form"
 *
 * Thesis: **there is no separate form and no group concept, because the document
 * already groups the boxes.** Headings, line position and adjacency are structure
 * the admin authored by writing the letter; extracting boxes into a list throws
 * that away and then asks the admin to type it back in (variant B) or asks the
 * specialist to live without it (variant A).
 *
 * So the specialist ticks boxes **in the letter itself**, with a progress rail
 * that jumps to the next unticked box. The cost is scrolling a 100-paragraph
 * document to answer 21 questions — judge whether the context is worth the
 * travel, especially against variant A's flat list which fits on one screen.
 *
 * On the admin side C also tests #31's ruling that a label **cannot** be derived
 * from surrounding text. C derives one anyway, as a *proposal* the admin
 * overrides — and the audit dock at the bottom counts exactly how often that
 * proposal collides. If the number is bad, C's admin half is dead and the ruling
 * is confirmed by demonstration rather than argument.
 */

import { useRef, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Group,
  Paper,
  Popover,
  Progress,
  ScrollArea,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowDown,
  IconCheckbox,
  IconLock,
  IconPencil,
} from '@tabler/icons-react';
import { FW, LAYOUT, Z } from '@/theme/ghost-theme';
import { LetterBox, LetterDoc } from './LetterDoc';
import { allBoxes, lineContext, paragraphCount, sectionOf, type BoxDef, type LetterFixture } from './fixture';

export const NAME = 'The document is the form';

interface Props {
  fixture: LetterFixture;
  surface: 'admin' | 'specialist';
}

export function VariantC({ fixture, surface }: Props) {
  return surface === 'admin' ? <AdminSide fixture={fixture} /> : <SpecialistSide fixture={fixture} />;
}

/** What C would propose as a label if it read the line the box sits on. */
function derivedLabel(fixture: LetterFixture, box: BoxDef): string {
  const line = lineContext(fixture, box.id);
  const lead = line.split(' / ')[0];
  return (lead || sectionOf(fixture, box.id) || 'Checkbox').slice(0, 64);
}

// ===========================================================================
// Admin — place in the document; the label is proposed, not typed
// ===========================================================================

function AdminSide({ fixture }: { fixture: LetterFixture }) {
  const boxes = allBoxes(fixture);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const labelOf = (b: BoxDef) => labels[b.id] ?? derivedLabel(fixture, b);

  // The measurement C exists to produce: how often does derivation collide?
  const byLabel = new Map<string, string[]>();
  for (const b of boxes) {
    const key = labelOf(b);
    byLabel.set(key, [...(byLabel.get(key) ?? []), b.id]);
  }
  const collisions = [...byLabel.entries()].filter(([, ids]) => ids.length > 1);

  const collidingIds = new Set(collisions.flatMap(([, ids]) => ids));

  const startEdit = (b: BoxDef) => {
    setEditing(b.id);
    setDraft(labelOf(b));
  };

  const commit = () => {
    if (editing) setLabels((prev) => ({ ...prev, [editing]: draft.trim() || 'Untitled' }));
    setEditing(null);
  };

  return (
    <Box p="md" pb={90}>
      <Paper withBorder p="lg">
        <Group justify="space-between" mb="xs">
          <Text size="xs" c="dimmed">
            Write mode · {paragraphCount(fixture)} paragraphs · {boxes.length} checkboxes
          </Text>
          <Button size="compact-xs" variant="light" color="action" leftSection={<IconCheckbox size={13} />}>
            Place checkbox at cursor
          </Button>
        </Group>

        <ScrollArea h="calc(100vh - 300px)" type="auto">
          <LetterDoc
            fixture={fixture}
            renderBox={(b) => (
              <Popover
                key={b.id}
                opened={editing === b.id}
                onChange={(o) => !o && setEditing(null)}
                position="top"
                withArrow
                shadow="md"
                width={300}
              >
                <Popover.Target>
                  <span onClick={() => startEdit(b)} style={{ cursor: 'pointer' }}>
                    <LetterBox ticked={b.mode === 'admin'} highlighted={collidingIds.has(b.id)} />
                  </span>
                </Popover.Target>
                <Popover.Dropdown>
                  <Stack gap="xs">
                    <Text size="xxs" c="dimmed">
                      Proposed from this line — override if it does not say enough
                    </Text>
                    <TextInput
                      size="xs"
                      value={draft}
                      onChange={(e) => setDraft(e.currentTarget.value)}
                      onKeyDown={(e) => e.key === 'Enter' && commit()}
                      data-autofocus
                    />
                    <Group gap={6}>
                      <Button size="compact-xs" onClick={commit}>Save label</Button>
                      <Text size="xxs" c="dimmed">id {b.id}</Text>
                    </Group>
                  </Stack>
                </Popover.Dropdown>
              </Popover>
            )}
            renderLineAffix={(block) => (
              <Group gap={4} mt={2} ml="lg">
                {block.boxes.map((b) => (
                  <Badge
                    key={b.id}
                    size="xs"
                    variant={labels[b.id] ? 'light' : 'outline'}
                    color={collidingIds.has(b.id) ? 'yellow' : labels[b.id] ? 'action' : 'gray'}
                    rightSection={<IconPencil size={9} />}
                    style={{ textTransform: 'none', fontWeight: FW.BODY, cursor: 'pointer' }}
                    onClick={() => startEdit(b)}
                  >
                    {labelOf(b)}
                  </Badge>
                ))}
              </Group>
            )}
          />
        </ScrollArea>
      </Paper>

      {/* Audit dock — the honest count of what derivation costs */}
      <Paper
        withBorder
        p="sm"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: Z.CONFIG_HEADER,
          borderRadius: 0,
        }}
      >
        <Group justify="space-between" wrap="nowrap">
          <Group gap="lg" wrap="nowrap">
            <Text size="sm" fw={FW.LABEL}>Labels</Text>
            <Text size="xs" c="dimmed">{boxes.length} boxes</Text>
            <Text size="xs" c="dimmed">{Object.keys(labels).length} overridden by hand</Text>
            {collidingIds.size > 0 ? (
              <Group gap={6} wrap="nowrap">
                <IconAlertTriangle size={14} color="var(--mantine-color-yellow-7)" />
                <Text size="xs" c="yellow.8" fw={FW.LABEL}>
                  {collidingIds.size} boxes share a label with another box
                </Text>
              </Group>
            ) : (
              <Text size="xs" c="green.7" fw={FW.LABEL}>every label is unique</Text>
            )}
          </Group>
          <ScrollArea w={480} type="auto">
            <Group gap={4} wrap="nowrap">
              {collisions.map(([label, ids]) => (
                <Badge key={label} size="xs" color="yellow" variant="light" style={{ textTransform: 'none' }}>
                  {label.slice(0, 26)} ×{ids.length}
                </Badge>
              ))}
            </Group>
          </ScrollArea>
        </Group>
      </Paper>
    </Box>
  );
}

// ===========================================================================
// Specialist — the letter is the input surface. No list, no extraction.
// ===========================================================================

function SpecialistSide({ fixture }: { fixture: LetterFixture }) {
  const boxes = allBoxes(fixture);
  const specialistBoxes = boxes.filter((b) => b.mode === 'specialist');
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const anchors = useRef<Record<string, HTMLDivElement | null>>({});

  const ticked = specialistBoxes.filter((b) => ticks[b.id]).length;
  const nextUnticked = specialistBoxes.find((b) => !ticks[b.id]);

  const jumpNext = () => {
    if (!nextUnticked) return;
    const el = anchors.current[nextUnticked.id];
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // The document's own structure, for free — no group had to be authored.
  const bySection = new Map<string, BoxDef[]>();
  for (const b of specialistBoxes) {
    const s = sectionOf(fixture, b.id) || 'Letter';
    bySection.set(s, [...(bySection.get(s) ?? []), b]);
  }
  const sections = [...bySection.entries()];

  return (
    <Group align="flex-start" gap="md" wrap="nowrap" p="md" h="calc(100vh - 140px)">
      <Paper withBorder style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Box p="xs" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
          <Text size="xs" c="dimmed">
            Step 4 of 5 — read the letter and tick what applies to this client
          </Text>
        </Box>
        <ScrollArea style={{ flex: 1 }} type="auto">
          <Box p="xl" style={{ maxWidth: LAYOUT.PAPER_MAX_WIDTH, margin: '0 auto' }}>
            <LetterDoc
              fixture={fixture}
              boxAnchor={(id) => (el) => {
                anchors.current[id] = el;
              }}
              renderBox={(b) => {
                const locked = b.mode === 'admin';
                return (
                  <LetterBox
                    ticked={locked ? true : !!ticks[b.id]}
                    locked={locked}
                    onClick={locked ? undefined : () => setTicks((t) => ({ ...t, [b.id]: !t[b.id] }))}
                    highlighted={!locked && b.id === nextUnticked?.id}
                  />
                );
              }}
            />
          </Box>
        </ScrollArea>
      </Paper>

      {/* Progress rail — the only chrome, because the letter is the form */}
      <Paper withBorder p="sm" style={{ width: 260, flexShrink: 0, alignSelf: 'stretch' }}>
        <Stack gap="sm">
          <div>
            <Text size="sm" fw={FW.HEADING}>{ticked} of {specialistBoxes.length} ticked</Text>
            <Progress value={(ticked / Math.max(1, specialistBoxes.length)) * 100} size="sm" mt={6} color="action" />
          </div>

          <Button
            size="compact-sm"
            variant="light"
            color="action"
            leftSection={<IconArrowDown size={13} />}
            onClick={jumpNext}
            disabled={!nextUnticked}
          >
            {nextUnticked ? 'Next unticked box' : 'All boxes answered'}
          </Button>

          <ScrollArea h="calc(100vh - 340px)" type="auto">
            <Stack gap="xs">
              {sections.map(([section, sBoxes]) => {
                const done = sBoxes.filter((b) => ticks[b.id]).length;
                return (
                  <div key={section}>
                    <Group gap={6} justify="space-between" wrap="nowrap">
                      <Text size="xxs" tt="uppercase" fw={FW.LABEL} c="dimmed" truncate title={section}>
                        {section}
                      </Text>
                      <Text size="xxs" c="dimmed">{done}/{sBoxes.length}</Text>
                    </Group>
                    <Stack gap={2} mt={2}>
                      {sBoxes.map((b) => (
                        <Group
                          key={b.id}
                          gap={6}
                          wrap="nowrap"
                          style={{ cursor: 'pointer' }}
                          onClick={() => anchors.current[b.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                        >
                          <Box
                            w={6}
                            h={6}
                            style={{
                              borderRadius: 3,
                              flexShrink: 0,
                              backgroundColor: ticks[b.id] ? 'var(--mantine-color-action-6)' : 'var(--mantine-color-gray-4)',
                            }}
                          />
                          <Text size="xxs" truncate title={b.label}>{b.label}</Text>
                        </Group>
                      ))}
                    </Stack>
                  </div>
                );
              })}

              {boxes.some((b) => b.mode === 'admin') && (
                <Group gap={6} wrap="nowrap" mt="xs">
                  <IconLock size={11} opacity={0.6} />
                  <Text size="xxs" c="dimmed">
                    {boxes.filter((b) => b.mode === 'admin').length} boxes set by the template
                  </Text>
                </Group>
              )}
            </Stack>
          </ScrollArea>
        </Stack>
      </Paper>
    </Group>
  );
}
