'use client';

/**
 * PROTOTYPE ONLY (#25) — Variant C: "Summary banner, jump to next".
 *
 * The editor is fully usable the instant the import lands. A sticky banner
 * above the sheet states the whole outcome in one line and offers one control:
 * Review next. Only *unresolved* things are decorated — the 15 that mapped
 * cleanly are left invisible, because there is nothing to do about them. The
 * correction UI docks at the bottom of the screen rather than at the marker,
 * so the paragraph under review is never covered.
 *
 * The bet: most detections need no decision, so showing all of them is the
 * crowding the admin objected to. Show the exceptions, count the rest.
 * The risk: "mapped" is taken on trust — a wrong mapping is invisible.
 *
 * Never merge to main.
 */

import { useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCircleCheck,
  IconX,
} from '@tabler/icons-react';
import { FW, Z } from '@/theme/ghost-theme';
import { LetterCanvas } from './LetterCanvas';
import {
  CLOSED_TAG_SET,
  DETECTIONS,
  STATUS_COLOR,
  STATUS_LABEL,
  counts,
  type Detection,
  type FidelityIssue,
} from './fixture';

export const VARIANT_C_NAME = 'Summary banner, jump to next';

interface Props {
  fidelity: FidelityIssue[];
  sourceLabel: string;
}

export function VariantC({ fidelity, sourceLabel }: Props) {
  const c = counts();
  const queue = DETECTIONS.filter(
    (d) => d.status === 'needs-tag' || d.status === 'ambiguous',
  );
  const [cursor, setCursor] = useState<number | null>(null);
  const [choices, setChoices] = useState<Record<string, string | null>>({});
  const [cleared, setCleared] = useState<Set<string>>(new Set());

  const remaining = queue.filter((d) => !cleared.has(d.id));
  const active: Detection | null = cursor === null ? null : queue[cursor] ?? null;

  const reviewNext = () => {
    const next = queue.findIndex((d) => !cleared.has(d.id));
    if (next === -1) return;
    setCursor(next);
    document
      .getElementById(`marker-${queue[next].id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const clearActive = () => {
    if (!active) return;
    setCleared((prev) => new Set(prev).add(active.id));
    const next = queue.findIndex((d) => !cleared.has(d.id) && d.id !== active.id);
    if (next === -1) {
      setCursor(null);
      return;
    }
    setCursor(next);
    document
      .getElementById(`marker-${queue[next].id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <Stack gap="sm">
      {/* The banner — one line, the whole outcome, one control. */}
      <Paper
        withBorder
        p="sm"
        radius="sm"
        style={{ position: 'sticky', top: 0, zIndex: Z.CONFIG_HEADER }}
      >
        <Group justify="space-between" wrap="nowrap">
          <Group gap="lg" wrap="nowrap">
            <Group gap={6} wrap="nowrap">
              <IconCircleCheck size={18} color="var(--mantine-color-teal-6)" />
              <Text size="sm">
                <Text span fw={FW.HEADING}>
                  {c.mapped}
                </Text>{' '}
                placeholders mapped
              </Text>
            </Group>
            <Text size="sm" c="dimmed">
              <Text span fw={FW.HEADING} c={remaining.length ? 'orange' : 'dimmed'}>
                {remaining.length}
              </Text>{' '}
              need a decision
            </Text>
            <Text size="sm" c="dimmed">
              <Text span fw={FW.HEADING}>
                {c.held}
              </Text>{' '}
              left as-is
            </Text>
            {fidelity.length > 0 && (
              <Group gap={6} wrap="nowrap">
                <IconAlertTriangle size={16} color="var(--mantine-color-orange-6)" />
                <Text size="sm" c="orange">
                  {fidelity.length} fidelity{' '}
                  {fidelity.length === 1 ? 'warning' : 'warnings'}
                </Text>
              </Group>
            )}
            <Badge variant="light" color="gray" size="sm">
              {sourceLabel}
            </Badge>
          </Group>

          <Button
            size="compact-sm"
            rightSection={<IconArrowRight size={14} />}
            onClick={reviewNext}
            disabled={remaining.length === 0}
          >
            Review next
          </Button>
        </Group>
      </Paper>

      {/* Document-wide fidelity notice sits under the banner, not in the flow. */}
      {fidelity
        .filter((f) => f.block === null)
        .map((issue) => (
          <Alert
            key={issue.id}
            variant="light"
            color="orange"
            icon={<IconAlertTriangle size={16} />}
            title={issue.title}
          >
            <Text size="sm">{issue.detail}</Text>
          </Alert>
        ))}

      <Group justify="center">
        <LetterCanvas
          highlight
          activeId={active?.id ?? null}
          showStatuses={['needs-tag', 'ambiguous']}
          onMarkerClick={(d) => setCursor(queue.findIndex((q) => q.id === d.id))}
          renderBeforeBlock={(index) => {
            const issues = fidelity.filter((f) => f.block === index);
            if (issues.length === 0) return null;
            return (
              <Stack gap="xs" mb="sm">
                {issues.map((issue) => (
                  <Alert
                    key={issue.id}
                    variant="light"
                    color="orange"
                    icon={<IconAlertTriangle size={14} />}
                    p="xs"
                    title={issue.title}
                  >
                    {issue.fix && (
                      <Button size="compact-xs" variant="light" color="orange">
                        {issue.fix}
                      </Button>
                    )}
                  </Alert>
                ))}
              </Stack>
            );
          }}
        />
      </Group>

      {/* The dock — correction happens here, never over the paragraph. */}
      {active && (
        <Paper
          shadow="lg"
          withBorder
          p="md"
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 'min(760px, calc(100vw - 48px))',
            zIndex: Z.MOBILE_NAV,
          }}
        >
          <Group justify="space-between" align="flex-end" wrap="nowrap">
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Group gap="xs">
                <Badge size="sm" variant="light" color={STATUS_COLOR[active.status]}>
                  {STATUS_LABEL[active.status]}
                </Badge>
                <Text size="sm" ff="monospace" fw={FW.HEADING}>
                  {active.raw}
                </Text>
              </Group>
              <Text size="xs" c="dimmed" lineClamp={2}>
                {active.reason}
              </Text>
            </Stack>

            <Group gap="xs" wrap="nowrap" align="flex-end">
              <Select
                size="xs"
                label="Smart tag"
                placeholder="Leave as plain text"
                data={[...CLOSED_TAG_SET]}
                value={choices[active.id] ?? null}
                onChange={(value) =>
                  setChoices((prev) => ({ ...prev, [active.id]: value }))
                }
                searchable
                clearable
                w={220}
              />
              <Button size="compact-sm" onClick={clearActive}>
                Apply &amp; next
              </Button>
              <ActionIcon variant="subtle" onClick={() => setCursor(null)} aria-label="Dismiss">
                <IconX size={16} />
              </ActionIcon>
            </Group>
          </Group>
        </Paper>
      )}

      <Box h={80} />
    </Stack>
  );
}
