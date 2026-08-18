'use client';

/**
 * PROTOTYPE ONLY (#32) — Variant B · "Authored groups"
 *
 * Thesis: **grouping is a first-class thing the admin authors.** Before placing
 * boxes the admin makes a group, names it, and declares whether it is *pick one*
 * or *pick any*; every box is inserted into the active group. The specialist then
 * gets a sectioned form with real section names and real mutual exclusion.
 *
 * This is the expensive option and the cost is deliberately visible: the input
 * sheet needs **seven groups authored before a single box is placed**, and the
 * two identical 3-across selectors only become tellable apart because the admin
 * typed two different names for them. Judge whether that typing is worth it.
 *
 * #31 did not decide whether mutual exclusion is modelled. B says yes — the
 * pick-one groups here render as radios and cannot both be answered. Enforcing
 * exclusion wrongly is worse than not enforcing it, so look hard at the two
 * groups marked "pick one" and say whether they really are.
 */

import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Paper,
  Radio,
  ScrollArea,
  SegmentedControl,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconCheckbox, IconFolderPlus, IconLock, IconPlus } from '@tabler/icons-react';
import { FW } from '@/theme/ghost-theme';
import { LetterBox, LetterDoc } from './LetterDoc';
import { allBoxes, paragraphCount, type Block, type BoxDef, type GroupDef, type LetterFixture } from './fixture';

export const NAME = 'Authored groups';

interface Props {
  fixture: LetterFixture;
  surface: 'admin' | 'specialist';
}

export function VariantB({ fixture, surface }: Props) {
  return surface === 'admin' ? <AdminSide fixture={fixture} /> : <SpecialistSide fixture={fixture} />;
}

// ===========================================================================
// Admin — a group manager sits where the tags rail was, and boxes go into it
// ===========================================================================

function AdminSide({ fixture }: { fixture: LetterFixture }) {
  const [groups, setGroups] = useState<GroupDef[]>(fixture.groups);
  const [extra, setExtra] = useState<BoxDef[]>([]);
  const [activeGroup, setActiveGroup] = useState<string | null>(fixture.groups[0]?.id ?? null);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupRule, setNewGroupRule] = useState<'one' | 'any'>('any');
  const [boxLabel, setBoxLabel] = useState('');

  const doc = useMemo<LetterFixture>(() => {
    if (extra.length === 0) return fixture;
    const appended: Block[] = extra.map((b) => ({ kind: 'boxLine', boxes: [b] }));
    return { ...fixture, blocks: [...fixture.blocks, ...appended] };
  }, [fixture, extra]);

  const boxes = allBoxes(doc);
  const groupName = (id?: string) => groups.find((g) => g.id === id)?.name ?? 'Ungrouped';
  const countIn = (id: string) => boxes.filter((b) => b.groupId === id).length;

  const addGroup = () => {
    if (!newGroupName.trim()) return;
    const g: GroupDef = { id: `g-new-${groups.length}`, name: newGroupName.trim(), rule: newGroupRule };
    setGroups((prev) => [...prev, g]);
    setActiveGroup(g.id);
    setNewGroupName('');
  };

  const addBox = () => {
    if (!activeGroup) return;
    setExtra((prev) => [
      ...prev,
      { id: `cb-new-${prev.length}`, label: boxLabel.trim() || 'Untitled checkbox', mode: 'specialist', groupId: activeGroup },
    ]);
    setBoxLabel('');
  };

  return (
    <Group align="flex-start" gap="md" wrap="nowrap" p="md">
      <Paper withBorder p="lg" style={{ flex: 1, minWidth: 0 }}>
        <Text size="xs" c="dimmed" mb="xs">
          Write mode · {paragraphCount(doc)} paragraphs · {boxes.length} checkboxes in {groups.length} groups
        </Text>
        <ScrollArea h="calc(100vh - 260px)" type="auto">
          <LetterDoc
            fixture={doc}
            renderBox={(b) => <LetterBox ticked={b.mode === 'admin'} locked highlighted={b.groupId === activeGroup} />}
            renderLineAffix={(block) => {
              const gid = block.boxes[0]?.groupId;
              if (!gid) return null;
              return (
                <Badge
                  size="xs"
                  variant={gid === activeGroup ? 'filled' : 'light'}
                  color={gid === activeGroup ? 'action' : 'gray'}
                  ml="xs"
                  style={{ textTransform: 'none', fontWeight: FW.BODY, cursor: 'pointer' }}
                  onClick={() => setActiveGroup(gid)}
                >
                  {groupName(gid)}
                </Badge>
              );
            }}
          />
        </ScrollArea>
      </Paper>

      {/* The rail is wider than #28's 200px because a group tree does not fit in 200px. */}
      <Paper withBorder style={{ width: 320, flexShrink: 0 }}>
        <Tabs defaultValue="groups">
          <Tabs.List>
            <Tabs.Tab value="tags">Tags</Tabs.Tab>
            <Tabs.Tab value="groups">Checkbox groups</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="tags" p="sm">
            <Stack gap={2}>
              {['Full Name', 'Mailing Address', "Today's Date", 'Item #', 'Creditor Name'].map((t) => (
                <Button key={t} variant="subtle" size="compact-xs" justify="flex-start" styles={{ label: { fontWeight: FW.BODY } }}>
                  {t}
                </Button>
              ))}
            </Stack>
          </Tabs.Panel>

          <Tabs.Panel value="groups" p="sm">
            <Stack gap="sm">
              <ScrollArea h={260} type="auto">
                <Stack gap={4}>
                  {groups.map((g) => {
                    const active = g.id === activeGroup;
                    return (
                      <Paper
                        key={g.id}
                        withBorder
                        p={6}
                        onClick={() => setActiveGroup(g.id)}
                        style={{
                          cursor: 'pointer',
                          borderColor: active ? 'var(--mantine-color-action-5)' : undefined,
                          backgroundColor: active ? 'var(--mantine-color-action-light)' : undefined,
                        }}
                      >
                        <Group gap={6} wrap="nowrap" justify="space-between">
                          <Text size="xs" fw={FW.LABEL} truncate title={g.name}>{g.name}</Text>
                          <Badge size="xs" variant="light" color={g.rule === 'one' ? 'red' : 'gray'}>
                            {g.rule === 'one' ? 'pick one' : 'pick any'}
                          </Badge>
                        </Group>
                        <Text size="xxs" c="dimmed">{countIn(g.id)} boxes</Text>
                      </Paper>
                    );
                  })}
                </Stack>
              </ScrollArea>

              <Divider label="New group" labelPosition="left" />
              <TextInput
                size="xs"
                placeholder="Group name"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.currentTarget.value)}
              />
              <SegmentedControl
                size="xs"
                fullWidth
                value={newGroupRule}
                onChange={(v) => setNewGroupRule(v as 'one' | 'any')}
                data={[
                  { value: 'any', label: 'Pick any' },
                  { value: 'one', label: 'Pick one' },
                ]}
              />
              <Button size="compact-xs" variant="light" leftSection={<IconFolderPlus size={12} />} onClick={addGroup}>
                Create group
              </Button>

              <Divider label="Insert box into group" labelPosition="left" />
              <Select
                size="xs"
                value={activeGroup}
                onChange={setActiveGroup}
                data={groups.map((g) => ({ value: g.id, label: g.name }))}
                comboboxProps={{ withinPortal: true }}
              />
              <TextInput
                size="xs"
                placeholder="Box label"
                value={boxLabel}
                onChange={(e) => setBoxLabel(e.currentTarget.value)}
              />
              <Button
                size="compact-xs"
                color="action"
                leftSection={<IconPlus size={12} />}
                onClick={addBox}
                disabled={!activeGroup}
              >
                Insert at cursor
              </Button>
            </Stack>
          </Tabs.Panel>
        </Tabs>
      </Paper>
    </Group>
  );
}

// ===========================================================================
// Specialist — one sectioned form, full width, with a section index
// ===========================================================================

function SpecialistSide({ fixture }: { fixture: LetterFixture }) {
  const boxes = allBoxes(fixture);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});

  const sections = fixture.groups
    .map((g) => ({ group: g, boxes: boxes.filter((b) => b.groupId === g.id) }))
    .filter((s) => s.boxes.length > 0);

  const setOne = (group: GroupDef, boxId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      for (const b of boxes) if (b.groupId === group.id) next[b.id] = false;
      next[boxId] = true;
      return next;
    });
  };

  const toggleAny = (boxId: string) => setAnswers((prev) => ({ ...prev, [boxId]: !prev[boxId] }));

  const answeredIn = (gid: string) => boxes.filter((b) => b.groupId === gid && answers[b.id]).length;
  const unresolved = sections.filter((s) => s.group.rule === 'one' && s.boxes.some((b) => b.mode === 'specialist') && answeredIn(s.group.id) === 0);

  const jump = (gid: string) => document.getElementById(`sec-${gid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <Box p="md">
      <Group align="flex-start" gap="lg" wrap="nowrap">
        {/* Section index — the thing a flat list cannot have */}
        <Box style={{ width: 240, flexShrink: 0, position: 'sticky', top: 24 }}>
          <Text size="xs" fw={FW.LABEL} tt="uppercase" c="dimmed" mb="xs">Sections</Text>
          <Stack gap={4}>
            {sections.map((s) => {
              const done = answeredIn(s.group.id) > 0;
              return (
                <Group
                  key={s.group.id}
                  gap={6}
                  wrap="nowrap"
                  onClick={() => jump(s.group.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {done ? <IconCheck size={13} color="var(--mantine-color-green-6)" /> : <Box w={13} />}
                  <Text size="xs" truncate title={s.group.name} style={{ flex: 1 }}>{s.group.name}</Text>
                  <Text size="xxs" c="dimmed">{answeredIn(s.group.id)}/{s.boxes.length}</Text>
                </Group>
              );
            })}
          </Stack>

          {unresolved.length > 0 && (
            <Paper withBorder p="xs" mt="md" style={{ borderColor: 'var(--mantine-color-yellow-5)' }}>
              <Group gap={6} wrap="nowrap" mb={4}>
                <IconAlertTriangle size={13} color="var(--mantine-color-yellow-7)" />
                <Text size="xxs" fw={FW.LABEL}>Needs a choice</Text>
              </Group>
              {unresolved.map((s) => (
                <Text key={s.group.id} size="xxs" c="dimmed" style={{ cursor: 'pointer' }} onClick={() => jump(s.group.id)}>
                  · {s.group.name}
                </Text>
              ))}
            </Paper>
          )}
        </Box>

        <Stack gap="lg" style={{ flex: 1, minWidth: 0, maxWidth: 720 }}>
          <div>
            <Text size="xs" c="dimmed" fw={FW.LABEL} tt="uppercase">Step 4 of 5</Text>
            <Title order={3}>Letter checkboxes</Title>
            <Text size="sm" c="dimmed">
              {sections.length} sections · {boxes.filter((b) => b.mode === 'specialist').length} boxes to answer
            </Text>
          </div>

          {sections.map((s) => (
            <Paper key={s.group.id} withBorder p="md" id={`sec-${s.group.id}`}>
              <Group justify="space-between" mb="xs">
                <Group gap={8}>
                  <IconCheckbox size={15} />
                  <Text fw={FW.HEADING} size="sm">{s.group.name}</Text>
                </Group>
                <Badge size="xs" variant="light" color={s.group.rule === 'one' ? 'red' : 'gray'}>
                  {s.group.rule === 'one' ? 'pick one' : 'pick any'}
                </Badge>
              </Group>

              {s.group.rule === 'one' ? (
                <Radio.Group
                  value={s.boxes.find((b) => answers[b.id])?.id ?? null}
                  onChange={(v) => setOne(s.group, v)}
                >
                  <Stack gap={6}>
                    {s.boxes.map((b) => (
                      <Radio key={b.id} value={b.id} label={b.label} size="xs" disabled={b.mode === 'admin'} />
                    ))}
                  </Stack>
                </Radio.Group>
              ) : (
                <Stack gap={6}>
                  {s.boxes.map((b) => {
                    const locked = b.mode === 'admin';
                    return (
                      <Group key={b.id} gap={8} wrap="nowrap" style={{ opacity: locked ? 0.55 : 1, fontSize: 15 }}>
                        <LetterBox
                          ticked={locked ? true : !!answers[b.id]}
                          locked={locked}
                          onClick={locked ? undefined : () => toggleAny(b.id)}
                        />
                        <Text size="sm">{b.label}</Text>
                        {locked && (
                          <Tooltip label="Set by the template" withArrow>
                            <IconLock size={11} opacity={0.6} />
                          </Tooltip>
                        )}
                      </Group>
                    );
                  })}
                </Stack>
              )}
            </Paper>
          ))}
        </Stack>
      </Group>
    </Box>
  );
}
