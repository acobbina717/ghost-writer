'use client';

/**
 * PROTOTYPE ONLY (#25) — Variant B: "A dedicated review pass".
 *
 * Import opens a full-screen pass before the editor exists. It mirrors the
 * shape already in this codebase (`LetterForm.tsx:633`, the fullScreen diff
 * Modal), so it is a familiar container. Every detection is a row; the row is
 * worked one at a time with its context beside it; the pass ends by opening
 * the editor.
 *
 * The bet: a blocking pass is the only thing that guarantees nothing is missed,
 * and a queue is far less crowded than a decorated document.
 * The risk: it is a wall between the admin and their letter, every single import.
 *
 * Never merge to main.
 */

import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Group,
  Modal,
  Progress,
  ScrollArea,
  Select,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCheck,
  IconEyeOff,
} from '@tabler/icons-react';
import { FW } from '@/theme/ghost-theme';
import {
  CHECKLIST_DETECTION,
  CLOSED_TAG_SET,
  DETECTIONS,
  DOCUMENT,
  STATUS_COLOR,
  STATUS_LABEL,
  type Detection,
  type FidelityIssue,
} from './fixture';

export const VARIANT_B_NAME = 'Dedicated review pass';

type Row =
  | { kind: 'fidelity'; issue: FidelityIssue }
  | { kind: 'detection'; detection: Detection };

interface Props {
  fidelity: FidelityIssue[];
  sourceLabel: string;
}

/** Synthetic context sentence with the marker cut out, so the row shows where it sits. */
function contextFor(detection: Detection): string {
  const block = DOCUMENT[detection.block];
  if (block?.type === 'table') return 'Inside the dispute-item table';
  if (block?.type === 'checklist') return 'Inside the enclosures checklist';
  return block?.text ?? '';
}

export function VariantB({ fidelity, sourceLabel }: Props) {
  const all = [...DETECTIONS, CHECKLIST_DETECTION];
  const needsYou = all.filter((d) => d.status === 'needs-tag' || d.status === 'ambiguous');
  const confirm = all.filter((d) => d.status === 'mapped');
  const held = all.filter((d) => d.status === 'held');

  const queue: Row[] = [
    ...fidelity.map((issue) => ({ kind: 'fidelity' as const, issue })),
    ...needsYou.map((detection) => ({ kind: 'detection' as const, detection })),
    ...confirm.map((detection) => ({ kind: 'detection' as const, detection })),
  ];

  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [choices, setChoices] = useState<Record<string, string | null>>({});

  const advance = () => {
    setDone((prev) => new Set(prev).add(index));
    setIndex((i) => Math.min(i + 1, queue.length - 1));
  };

  const row = queue[index];

  return (
    <Modal
      opened
      onClose={() => undefined}
      withCloseButton={false}
      fullScreen
      title={
        <Group gap="sm">
          <Text fw={FW.HEADING}>Review the import</Text>
          <Badge variant="light" color="gray">
            {sourceLabel}
          </Badge>
        </Group>
      }
    >
      <Stack gap="md" h="calc(100vh - 120px)">
        <Progress value={(done.size / queue.length) * 100} size="sm" />

        <Group align="stretch" gap="lg" style={{ flex: 1, minHeight: 0 }} wrap="nowrap">
          {/* LEFT — the queue */}
          <Box w={360} style={{ flexShrink: 0 }}>
            <ScrollArea h="100%" type="auto">
              <Stack gap="xs" pr="sm">
                <QueueHeading
                  label="Fidelity"
                  count={fidelity.length}
                  hint="What the import got wrong"
                />
                {queue.map((r, i) =>
                  r.kind === 'fidelity' ? (
                    <QueueRow
                      key={r.issue.id}
                      active={i === index}
                      done={done.has(i)}
                      onClick={() => setIndex(i)}
                      title={r.issue.title}
                      color="orange"
                    />
                  ) : null,
                )}

                <QueueHeading
                  label="Needs you"
                  count={needsYou.length}
                  hint="No tag exists, or no field identity"
                />
                {queue.map((r, i) =>
                  r.kind === 'detection' &&
                  (r.detection.status === 'needs-tag' || r.detection.status === 'ambiguous') ? (
                    <QueueRow
                      key={r.detection.id}
                      active={i === index}
                      done={done.has(i)}
                      onClick={() => setIndex(i)}
                      title={r.detection.raw}
                      color={STATUS_COLOR[r.detection.status]}
                      mono
                    />
                  ) : null,
                )}

                <QueueHeading
                  label="Confirm"
                  count={confirm.length}
                  hint="Mapped — glance and move on"
                />
                {queue.map((r, i) =>
                  r.kind === 'detection' && r.detection.status === 'mapped' ? (
                    <QueueRow
                      key={r.detection.id}
                      active={i === index}
                      done={done.has(i)}
                      onClick={() => setIndex(i)}
                      title={r.detection.raw}
                      subtitle={r.detection.tag}
                      color="teal"
                      mono
                    />
                  ) : null,
                )}

                <QueueHeading
                  label="Left as-is"
                  count={held.length}
                  hint="Checkboxes, conditionals, blank rules — not in the queue"
                />
                <Text size="xs" c="dimmed" px="xs" pb="md">
                  {held.map((d) => d.raw).slice(0, 6).join('  ·  ')} …
                </Text>
              </Stack>
            </ScrollArea>
          </Box>

          <Divider orientation="vertical" />

          {/* RIGHT — the one thing being decided */}
          <Box style={{ flex: 1, minWidth: 0 }}>
            {row?.kind === 'fidelity' ? (
              <Stack gap="md">
                <Group gap="sm">
                  <ThemeIcon color="orange" variant="light" size="lg">
                    <IconAlertTriangle size={18} />
                  </ThemeIcon>
                  <Text fw={FW.HEADING} size="lg">
                    {row.issue.title}
                  </Text>
                </Group>
                <Text size="sm">{row.issue.detail}</Text>
                <Group>
                  {row.issue.fix && <Button variant="light">{row.issue.fix}</Button>}
                  <Button variant="subtle" onClick={advance}>
                    I&apos;ll handle it in the editor
                  </Button>
                </Group>
              </Stack>
            ) : row ? (
              <Stack gap="md">
                <Group gap="sm">
                  <Badge variant="light" color={STATUS_COLOR[row.detection.status]}>
                    {STATUS_LABEL[row.detection.status]}
                  </Badge>
                  <Text size="xs" c="dimmed">
                    {index + 1} of {queue.length}
                  </Text>
                </Group>

                <Text ff="monospace" fw={FW.HEADING} size="xl">
                  {row.detection.raw}
                </Text>

                <Card withBorder padding="md" radius="sm">
                  <Text size="xs" c="dimmed" mb={4} tt="uppercase">
                    In context
                  </Text>
                  <Text size="sm" style={{ lineHeight: 1.7 }}>
                    {contextFor(row.detection)}
                  </Text>
                </Card>

                <Text size="sm" c="dimmed">
                  {row.detection.reason}
                </Text>

                <Select
                  label="Smart tag"
                  placeholder="Leave as plain text"
                  data={[...CLOSED_TAG_SET]}
                  value={choices[row.detection.id] ?? row.detection.tag ?? null}
                  onChange={(value) =>
                    setChoices((prev) => ({ ...prev, [row.detection.id]: value }))
                  }
                  searchable
                  clearable
                  w={320}
                />

                <Group>
                  <Button leftSection={<IconCheck size={16} />} onClick={advance}>
                    Accept
                  </Button>
                  <Button
                    variant="subtle"
                    leftSection={<IconEyeOff size={16} />}
                    onClick={advance}
                  >
                    Leave as plain text
                  </Button>
                </Group>
              </Stack>
            ) : null}
          </Box>
        </Group>

        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {done.size} of {queue.length} reviewed
          </Text>
          <Button rightSection={<IconArrowRight size={16} />}>Open in editor</Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function QueueHeading({
  label,
  count,
  hint,
}: {
  label: string;
  count: number;
  hint: string;
}) {
  return (
    <Box pt="sm">
      <Group gap={6}>
        <Text size="xs" fw={FW.LABEL} tt="uppercase" c="dimmed">
          {label}
        </Text>
        <Badge size="xs" variant="light" color="gray">
          {count}
        </Badge>
      </Group>
      <Text size="xs" c="dimmed">
        {hint}
      </Text>
    </Box>
  );
}

function QueueRow({
  active,
  done,
  onClick,
  title,
  subtitle,
  color,
  mono,
}: {
  active: boolean;
  done: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  color: string;
  mono?: boolean;
}) {
  return (
    <Card
      withBorder
      padding="xs"
      radius="sm"
      onClick={onClick}
      style={{
        cursor: 'pointer',
        borderColor: active ? `var(--mantine-color-${color}-6)` : undefined,
        opacity: done ? 0.5 : 1,
      }}
    >
      <Group gap={8} wrap="nowrap">
        {done && <IconCheck size={13} />}
        <Text size="xs" ff={mono ? 'monospace' : undefined} truncate>
          {title}
        </Text>
        {subtitle && (
          <Text size="xs" c="dimmed" ff="monospace" truncate>
            → {subtitle}
          </Text>
        )}
      </Group>
    </Card>
  );
}
