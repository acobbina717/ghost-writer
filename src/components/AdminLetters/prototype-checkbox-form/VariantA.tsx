'use client';

/**
 * PROTOTYPE ONLY (#32) — Variant A · "Flat list, the line as context"
 *
 * Thesis: **grouping is not modelled at all.** A checkbox is inserted exactly the
 * way a smart tag is — one click from the rail, one field for the label — and the
 * specialist gets a flat ordered list of every box in the letter. Disambiguation
 * comes from showing the *line the box sits on*, not from a group the admin had
 * to author.
 *
 * This is the cheapest thing that could work, and it is the null hypothesis #31
 * item 3 asks about. Its known weak point is deliberately left exposed: the two
 * byte-identical 3-across selectors produce six rows whose label AND context line
 * are the same. Look at rows 1–3 against rows 12–14 and decide whether that is
 * survivable.
 */

import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Paper,
  Popover,
  ScrollArea,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconCheckbox, IconLock, IconPlus } from '@tabler/icons-react';
import { FW, LAYOUT } from '@/theme/ghost-theme';
import { LetterBox, LetterDoc } from './LetterDoc';
import { allBoxes, lineContext, paragraphCount, type Block, type BoxDef, type LetterFixture } from './fixture';

export const NAME = 'Flat list, line as context';

interface Props {
  fixture: LetterFixture;
  surface: 'admin' | 'specialist';
}

export function VariantA({ fixture, surface }: Props) {
  return surface === 'admin' ? <AdminSide fixture={fixture} /> : <SpecialistSide fixture={fixture} />;
}

// ===========================================================================
// Admin — insert is one click and one field. No group concept exists.
// ===========================================================================

function AdminSide({ fixture }: { fixture: LetterFixture }) {
  const [extra, setExtra] = useState<BoxDef[]>([]);
  const [label, setLabel] = useState('');
  const [preTicked, setPreTicked] = useState(false);
  const [open, setOpen] = useState(false);

  const doc = useMemo<LetterFixture>(() => {
    if (extra.length === 0) return fixture;
    const appended: Block[] = extra.map((b) => ({ kind: 'boxLine', boxes: [b] }));
    return { ...fixture, blocks: [...fixture.blocks, ...appended] };
  }, [fixture, extra]);

  const boxes = allBoxes(doc);

  const insert = () => {
    setExtra((prev) => [
      ...prev,
      { id: `cb-new-${prev.length}`, label: label.trim() || 'Untitled checkbox', mode: preTicked ? 'admin' : 'specialist' },
    ]);
    setLabel('');
    setPreTicked(false);
    setOpen(false);
  };

  return (
    <Group align="flex-start" gap="md" wrap="nowrap" p="md">
      <Paper withBorder p="lg" style={{ flex: 1, minWidth: 0 }}>
        <Text size="xs" c="dimmed" mb="xs">
          Write mode · {paragraphCount(doc)} paragraphs · {boxes.length} checkboxes
        </Text>
        <ScrollArea h="calc(100vh - 260px)" type="auto">
          <LetterDoc fixture={doc} renderBox={(b) => <LetterBox ticked={b.mode === 'admin'} locked />} />
        </ScrollArea>
      </Paper>

      {/* #28: one permanent 200px smart-tags rail in Write mode */}
      <Paper withBorder p="sm" style={{ width: LAYOUT.GUTTER_WIDE, flexShrink: 0 }}>
        <Stack gap="sm">
          <div>
            <Text size="sm" fw={FW.HEADING}>Smart Tags</Text>
            <Text size="xxs" c="dimmed">Click to insert at cursor</Text>
          </div>
          <Stack gap={2}>
            {['Full Name', 'Mailing Address', "Today's Date", 'Item #', 'Creditor Name'].map((t) => (
              <Button key={t} variant="subtle" size="compact-xs" justify="flex-start" styles={{ label: { fontWeight: FW.BODY } }}>
                {t}
              </Button>
            ))}
          </Stack>

          <Divider />

          {/* A checkbox is inserted from the same rail as a tag, and looks like one. */}
          <Popover opened={open} onChange={setOpen} position="left-start" withArrow shadow="md" width={260}>
            <Popover.Target>
              <Button
                variant="light"
                color="action"
                size="compact-sm"
                leftSection={<IconCheckbox size={14} />}
                onClick={() => setOpen((o) => !o)}
                fullWidth
              >
                Insert checkbox
              </Button>
            </Popover.Target>
            <Popover.Dropdown>
              <Stack gap="xs">
                <TextInput
                  size="xs"
                  label="Label"
                  placeholder="What is the specialist agreeing to?"
                  value={label}
                  onChange={(e) => setLabel(e.currentTarget.value)}
                  data-autofocus
                />
                <Switch
                  size="xs"
                  label="Pre-tick — my mark, not the specialist's"
                  checked={preTicked}
                  onChange={(e) => setPreTicked(e.currentTarget.checked)}
                />
                <Button size="compact-xs" leftSection={<IconPlus size={12} />} onClick={insert}>
                  Insert at cursor
                </Button>
              </Stack>
            </Popover.Dropdown>
          </Popover>

          <Divider />

          {/* What the admin authors is exactly what the specialist will see. */}
          <Text size="xxs" c="dimmed" tt="uppercase" fw={FW.LABEL}>
            Checkboxes · {boxes.length}
          </Text>
          <ScrollArea h={220} type="auto">
            <Stack gap={2}>
              {boxes.map((b, i) => (
                <Group key={b.id} gap={4} wrap="nowrap">
                  <Text size="xxs" c="dimmed" w={16} ta="right">{i + 1}</Text>
                  <Text size="xs" truncate title={b.label}>{b.label}</Text>
                  {b.mode === 'admin' && <IconLock size={11} opacity={0.5} />}
                </Group>
              ))}
            </Stack>
          </ScrollArea>
        </Stack>
      </Paper>
    </Group>
  );
}

// ===========================================================================
// Specialist — one flat list, in document order, each row carrying its line
// ===========================================================================

function SpecialistSide({ fixture }: { fixture: LetterFixture }) {
  const boxes = allBoxes(fixture);
  const specialistBoxes = boxes.filter((b) => b.mode === 'specialist');
  const [ticks, setTicks] = useState<Record<string, boolean>>({});

  const toggle = (id: string) => setTicks((t) => ({ ...t, [id]: !t[id] }));
  const tickedCount = specialistBoxes.filter((b) => ticks[b.id]).length;

  return (
    <Group align="flex-start" gap="md" wrap="nowrap" p="md" h="calc(100vh - 140px)">
      <Paper withBorder style={{ flex: '0 0 480px', display: 'flex', flexDirection: 'column' }}>
        <Box p="md" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
          <Text size="xs" c="dimmed" fw={FW.LABEL} tt="uppercase">Step 4 of 5</Text>
          <Title order={4}>Letter checkboxes</Title>
          <Text size="xs" c="dimmed">
            {tickedCount} of {specialistBoxes.length} ticked
          </Text>
        </Box>

        <ScrollArea style={{ flex: 1 }} type="auto">
          <Stack gap={0} p="sm">
            {boxes.map((b, i) => {
              const locked = b.mode === 'admin';
              return (
                <Box
                  key={b.id}
                  p="xs"
                  style={{ borderBottom: '1px solid var(--mantine-color-default-border)', opacity: locked ? 0.55 : 1 }}
                >
                  <Group gap="xs" wrap="nowrap" align="flex-start">
                    <Text size="xs" c="dimmed" w={20} ta="right" mt={2}>{i + 1}</Text>
                    <Box style={{ fontSize: 15 }}>
                      <LetterBox
                        ticked={locked ? true : !!ticks[b.id]}
                        locked={locked}
                        onClick={locked ? undefined : () => toggle(b.id)}
                      />
                    </Box>
                    <Box style={{ minWidth: 0, flex: 1 }}>
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={FW.LABEL}>{b.label}</Text>
                        {locked && <Badge size="xs" variant="light" color="gray" leftSection={<IconLock size={9} />}>template</Badge>}
                      </Group>
                      <Text size="xxs" c="dimmed" lineClamp={2}>
                        {lineContext(fixture, b.id) || '—'}
                      </Text>
                    </Box>
                  </Group>
                </Box>
              );
            })}
          </Stack>
        </ScrollArea>
      </Paper>

      <Paper withBorder style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Text size="xs" c="dimmed" p="xs">Preview — read only</Text>
        <ScrollArea style={{ flex: 1 }} type="auto">
          <Box p="lg">
            <LetterDoc
              fixture={fixture}
              compact
              renderBox={(b) => <LetterBox ticked={b.mode === 'admin' ? true : !!ticks[b.id]} locked />}
            />
          </Box>
        </ScrollArea>
      </Paper>
    </Group>
  );
}
