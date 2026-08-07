'use client';

/**
 * PROTOTYPE ONLY (#25) — Variant A: "Inline in the canvas".
 *
 * No review mode at all. The import lands straight in the editor with every
 * detection decorated where it sits, and correction happens in place. Fidelity
 * problems are rendered *in the document flow*, at the paragraph they affected,
 * so a dropped table is impossible to scroll past without seeing it.
 *
 * The bet: the document is the review surface. Nothing competes with it.
 * The risk: nothing forces a pass, and a letter with 28 decorations looks busy.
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
  IconChevronLeft,
  IconChevronRight,
  IconX,
} from '@tabler/icons-react';
import { Z } from '@/theme/ghost-theme';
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

export const VARIANT_A_NAME = 'Inline in the canvas';

interface Props {
  fidelity: FidelityIssue[];
}

export function VariantA({ fidelity }: Props) {
  const [active, setActive] = useState<Detection | null>(null);
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const [resolved, setResolved] = useState<Record<string, string>>({});

  const c = counts();
  const outstanding = DETECTIONS.filter(
    (d) => (d.status === 'needs-tag' || d.status === 'ambiguous') && !resolved[d.id],
  );

  const openAt = (detection: Detection) => {
    const el = document.getElementById(`marker-${detection.id}`);
    const rect = el?.getBoundingClientRect();
    setActive(detection);
    setAnchor(
      rect
        ? { top: rect.bottom + 8, left: Math.min(rect.left, window.innerWidth - 360) }
        : null,
    );
  };

  const jump = (delta: number) => {
    if (outstanding.length === 0) return;
    const currentIndex = active ? outstanding.findIndex((d) => d.id === active.id) : -1;
    const next =
      outstanding[(currentIndex + delta + outstanding.length) % outstanding.length];
    document.getElementById(`marker-${next.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => openAt(next), 300);
  };

  return (
    <Box style={{ position: 'relative' }}>
      <LetterCanvas
        highlight
        activeId={active?.id ?? null}
        onMarkerClick={openAt}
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
                  icon={<IconAlertTriangle size={16} />}
                  title={issue.title}
                  p="xs"
                >
                  <Text size="xs">{issue.detail}</Text>
                  {issue.fix && (
                    <Button size="compact-xs" variant="light" color="orange" mt={6}>
                      {issue.fix}
                    </Button>
                  )}
                </Alert>
              ))}
            </Stack>
          );
        }}
      />

      {/* Document-wide fidelity notices have nowhere in the flow to sit, so they
          ride at the top of the sheet. */}
      {fidelity.some((f) => f.block === null) && (
        <Box style={{ position: 'absolute', top: -8, left: 0, right: 0 }} />
      )}

      {/* The only persistent chrome: a counter that does not explain itself. */}
      <Paper
        shadow="md"
        radius="xl"
        withBorder
        px="sm"
        py={6}
        style={{
          position: 'fixed',
          bottom: 76,
          right: 24,
          zIndex: Z.MOBILE_NAV,
        }}
      >
        <Group gap="xs" wrap="nowrap">
          <ActionIcon variant="subtle" size="sm" onClick={() => jump(-1)} aria-label="Previous">
            <IconChevronLeft size={14} />
          </ActionIcon>
          <Text size="xs" fw={600} style={{ whiteSpace: 'nowrap' }}>
            {outstanding.length === 0
              ? `${c.mapped} mapped · all clear`
              : `${outstanding.length} need you`}
          </Text>
          <ActionIcon variant="subtle" size="sm" onClick={() => jump(1)} aria-label="Next">
            <IconChevronRight size={14} />
          </ActionIcon>
        </Group>
      </Paper>

      {active && (
        <Paper
          shadow="lg"
          withBorder
          p="sm"
          w={340}
          style={{
            position: 'fixed',
            top: anchor?.top ?? 120,
            left: anchor?.left ?? 120,
            zIndex: Z.MOBILE_NAV + 5,
          }}
        >
          <Stack gap="xs">
            <Group justify="space-between" wrap="nowrap">
              <Badge size="sm" variant="light" color={STATUS_COLOR[active.status]}>
                {STATUS_LABEL[active.status]}
              </Badge>
              <ActionIcon variant="subtle" size="sm" onClick={() => setActive(null)} aria-label="Close">
                <IconX size={14} />
              </ActionIcon>
            </Group>
            <Text size="sm" fw={600} ff="monospace">
              {active.raw}
            </Text>
            <Text size="xs" c="dimmed">
              {active.reason}
            </Text>
            <Select
              size="xs"
              label="Smart tag"
              placeholder="Leave as plain text"
              data={[...CLOSED_TAG_SET]}
              value={resolved[active.id] ?? active.tag ?? null}
              onChange={(value) =>
                setResolved((prev) => ({ ...prev, [active.id]: value ?? '' }))
              }
              searchable
              clearable
            />
            <Group gap="xs" justify="flex-end">
              <Button size="compact-xs" variant="subtle" onClick={() => setActive(null)}>
                Leave as text
              </Button>
              <Button size="compact-xs" onClick={() => setActive(null)}>
                Accept
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}
    </Box>
  );
}
