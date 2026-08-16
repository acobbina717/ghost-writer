'use client';

/**
 * PROTOTYPE ONLY (#28) — remove with branch `prototype/authoring-screen`.
 *
 * Content-level pieces the three variants compose. Deliberately NOT a shared
 * layout: each variant is free to throw the arrangement away, which is the
 * whole point of the exercise. Nothing here mutates — every action is a stub.
 */

import { useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Collapse,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconSunglasses,
} from '@tabler/icons-react';
import type { Editor } from '@tiptap/react';
import { TiptapEditor } from '@/components/TiptapEditor';
import { IframePreview } from '@/components/IframePreview';
import { LAYOUT, FW } from '@/theme/ghost-theme';
import { hydrateTemplate } from '@/lib/hydrateTemplate';
import { wrapHtmlForPreview } from '@/lib/pdf-utils';
import { buildSampleData } from '@/lib/utils';
import { useEyeComfort } from '@/hooks/useEyeComfort';
import { CRA_OPTIONS } from '@/lib/constants';
import { DISPUTE_TYPES } from '../../../../convex/constants';
import {
  CRA_LABEL,
  FIXTURE_IMPORT,
  FIXTURE_MAPPED,
  FIXTURE_NEEDS_TAG,
  FIXTURE_VERSIONS,
  type FIXTURE_SETTINGS,
} from './fixture';

/** Every action in this prototype is a stub — nothing reaches Convex. */
export function stub(label: string) {
  notifications.show({
    title: 'Prototype',
    message: `"${label}" is a stub — nothing was saved, published or changed.`,
    color: 'grape',
    autoClose: 2500,
  });
}

export type Settings = typeof FIXTURE_SETTINGS;

// ---------------------------------------------------------------------------
// Letter settings — the four config fields, plus the two #22 added and #48's slot
// ---------------------------------------------------------------------------

export function SettingsFields({
  settings,
  onChange,
  compact = false,
}: {
  settings: Settings;
  onChange: (next: Settings) => void;
  compact?: boolean;
}) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    onChange({ ...settings, [key]: value });

  return (
    <Stack gap={compact ? 'sm' : 'md'}>
      <TextInput
        label="Title"
        value={settings.title}
        onChange={(e) => set('title', e.target.value)}
        required
      />
      <MultiSelect
        label="Dispute Types"
        data={[...DISPUTE_TYPES]}
        value={settings.disputeTypes}
        onChange={(v) => set('disputeTypes', v)}
        required
      />
      <MultiSelect
        label="Applicable CRAs"
        data={CRA_OPTIONS}
        value={settings.applicableCRAs}
        onChange={(v) => set('applicableCRAs', v)}
        required
      />
      <Group grow align="flex-start">
        <NumberInput
          label="Max items (hard)"
          description="Blocks generation"
          value={settings.maxDisputeItems}
          onChange={(v) => set('maxDisputeItems', Number(v) || 0)}
          min={1}
          max={20}
        />
        <NumberInput
          label="Recommended items"
          description="Advisory only"
          value={settings.recommendedMaxItems}
          onChange={(v) => set('recommendedMaxItems', Number(v) || 0)}
          min={1}
          max={20}
        />
      </Group>
      <Select
        label="Recommended delivery channel"
        description="#48 — not yet decided; shown here only to claim the space"
        data={[
          { value: 'mail', label: 'Certified mail' },
          { value: 'fax', label: 'Fax' },
          { value: 'online', label: 'Online portal' },
        ]}
        value={settings.recommendedChannel}
        onChange={(v) => set('recommendedChannel', v ?? 'mail')}
      />
    </Stack>
  );
}

/** One-line read-only restatement of the settings, for variants that hide the panel. */
export function SettingsSummary({ settings }: { settings: Settings }) {
  return (
    <Group gap="xs" wrap="wrap">
      {settings.disputeTypes.map((t) => (
        <Badge key={t} variant="light" size="sm">{t}</Badge>
      ))}
      {settings.applicableCRAs.map((c) => (
        <Badge key={c} variant="outline" size="sm" color="gray">{CRA_LABEL[c] ?? c}</Badge>
      ))}
      <Badge variant="light" size="sm" color="gray">max {settings.maxDisputeItems}</Badge>
    </Group>
  );
}

// ---------------------------------------------------------------------------
// The paper — Tiptap on the white sheet
// ---------------------------------------------------------------------------

export function LetterPaper({
  content,
  onChange,
  disputeTypes,
  onEditorReady,
  maxWidth = LAYOUT.PAPER_MAX_WIDTH,
}: {
  content: string;
  onChange: (html: string) => void;
  disputeTypes: string[];
  onEditorReady: (editor: Editor | null) => void;
  maxWidth?: number | string;
}) {
  return (
    <Paper
      shadow="sm"
      p="xl"
      style={{ maxWidth, width: '100%', backgroundColor: 'var(--bg-surface)' }}
    >
      <TiptapEditor
        content={content}
        onChange={onChange}
        disputeTypes={disputeTypes}
        hideSidebar
        onEditorReady={onEditorReady}
      />
    </Paper>
  );
}

// ---------------------------------------------------------------------------
// Live sample preview
// ---------------------------------------------------------------------------

export function PreviewPane({
  content,
  disputeTypes,
  title = 'LIVE SAMPLE PREVIEW',
}: {
  content: string;
  disputeTypes: string[];
  title?: string;
}) {
  const { dimPreview, toggle, filterStyle } = useEyeComfort();
  const html = useMemo(() => {
    if (!content) return '';
    return wrapHtmlForPreview(hydrateTemplate(content, buildSampleData(disputeTypes)), true);
  }, [content, disputeTypes]);

  return (
    <Stack h="100%" gap="sm" style={{ minHeight: 0 }}>
      <Group justify="space-between" align="center">
        <Text fw={FW.HEADING} size="xs" tt="uppercase" c="dimmed" style={{ letterSpacing: 'var(--ls-wide)' }}>
          {title}
        </Text>
        <Tooltip label="Eye Comfort" withArrow>
          <ActionIcon
            variant={dimPreview ? 'filled' : 'subtle'}
            color={dimPreview ? 'yellow.6' : 'gray'}
            size="sm"
            onClick={toggle}
            aria-label="Toggle eye comfort mode"
          >
            <IconSunglasses size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <IframePreview
        html={html}
        dimPreview={dimPreview}
        eyeComfortFilter={filterStyle}
        watermark="SAMPLE TEMPLATE"
        style={{ flex: 1, minHeight: 0 }}
      />
    </Stack>
  );
}

// ---------------------------------------------------------------------------
// #25 — the import banner. One line, one control, mapped count expands inline.
// ---------------------------------------------------------------------------

const VERDICT_COLOR = { green: 'green', amber: 'yellow', red: 'red' } as const;

export function ImportBanner({ onReviewNext }: { onReviewNext?: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const v = FIXTURE_IMPORT;

  return (
    <Paper withBorder radius="sm" p="sm" bg={`${VERDICT_COLOR[v.verdict]}.0`}>
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <Group gap="xs" wrap="wrap" style={{ flex: 1 }}>
          {v.verdict === 'amber' && <IconAlertTriangle size={16} color="var(--mantine-color-yellow-7)" />}
          <UnstyledButton onClick={() => setExpanded((e) => !e)}>
            <Group gap={4}>
              <Text size="sm" fw={FW.HEADING} td="underline">{v.mapped} mapped</Text>
              {expanded ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />}
            </Group>
          </UnstyledButton>
          <Text size="sm" c="dimmed">·</Text>
          <Text size="sm">{v.needsTag} need a decision</Text>
          <Text size="sm" c="dimmed">·</Text>
          <Text size="sm" c="dimmed">{v.leftAsIs} left as-is</Text>
          <Text size="sm" c="dimmed">·</Text>
          <Text size="sm" c="dimmed">{v.literalCheckboxMarkers} checkbox markers kept as text</Text>
          {v.warnings.map((w) => (
            <Badge key={w.page} size="sm" color="yellow" variant="light">p.{w.page} fidelity</Badge>
          ))}
        </Group>
        <Button size="compact-sm" onClick={onReviewNext ?? (() => stub('Review next'))}>
          Review next
        </Button>
      </Group>

      <Collapse expanded={expanded}>
        <Stack gap={2} mt="sm" pl="md">
          {FIXTURE_MAPPED.map((m) => (
            <Group key={m.marker} gap="xs">
              <Text size="xs" c="dimmed" ff="monospace">{m.marker}</Text>
              <Text size="xs" c="dimmed">→</Text>
              <Text size="xs" ff="monospace">{m.tag}</Text>
            </Group>
          ))}
          <Text size="xs" c="dimmed" fs="italic" mt={4}>
            …and {FIXTURE_MAPPED.length < 44 ? 44 - FIXTURE_MAPPED.length : 0} more
          </Text>
          {v.warnings.map((w) => (
            <Text key={w.page} size="xs" c="yellow.8" mt={4}>p.{w.page} — {w.text}</Text>
          ))}
        </Stack>
      </Collapse>
    </Paper>
  );
}

/** #25 — the correction UI docks at the bottom so the paragraph under review is never covered. */
export function CorrectionDock({ onDismiss }: { onDismiss: () => void }) {
  const [index, setIndex] = useState(0);
  const item = FIXTURE_NEEDS_TAG[index % FIXTURE_NEEDS_TAG.length];

  return (
    <Paper withBorder p="sm" radius={0} style={{ borderLeft: 0, borderRight: 0, borderBottom: 0 }}>
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <Badge color="yellow" variant="light">needs a tag</Badge>
          <Text size="sm" ff="monospace">{item.marker}</Text>
          <Text size="sm" c="dimmed">{item.reason}</Text>
        </Group>
        <Group gap="xs" wrap="nowrap">
          <Select
            size="xs"
            w={200}
            placeholder="Map to a tag…"
            data={FIXTURE_MAPPED.map((m) => m.tag)}
            onChange={() => stub('Map marker')}
          />
          <Button size="compact-sm" variant="light" onClick={() => setIndex((i) => i + 1)}>
            Leave as-is
          </Button>
          <Button size="compact-sm" onClick={() => setIndex((i) => i + 1)}>Next</Button>
          <ActionIcon variant="subtle" color="gray" onClick={onDismiss} aria-label="Close review">
            ✕
          </ActionIcon>
        </Group>
      </Group>
    </Paper>
  );
}

// ---------------------------------------------------------------------------
// #34 — version badges, gated on usage count
// ---------------------------------------------------------------------------

export function VersionBadges({ vertical = false }: { vertical?: boolean }) {
  const Wrapper = vertical ? Stack : Group;
  return (
    <Wrapper gap="xs">
      {FIXTURE_VERSIONS.map((v) => {
        const used = v.usageCount > 0;
        return (
          <Group key={v.id} gap={6} wrap="nowrap">
            <Badge variant="light" size="sm">v{v.versionNumber}</Badge>
            <Text size="xs" c="dimmed">
              {used ? `${v.usageCount} sent` : 'unused'}
              {v.successRate !== null && ` · ${Math.round(v.successRate * 100)}%`}
            </Text>
            <Tooltip
              label={used ? `Used by ${v.usageCount} rounds — revise instead` : 'Unpublish and edit in place'}
              withArrow
            >
              <Box>
                <Button
                  size="compact-xs"
                  variant="subtle"
                  disabled={used}
                  onClick={() => stub('Unpublish & edit')}
                >
                  Unpublish &amp; edit
                </Button>
              </Box>
            </Tooltip>
            <Button size="compact-xs" variant="subtle" onClick={() => stub('Revise')}>Revise</Button>
          </Group>
        );
      })}
    </Wrapper>
  );
}

// ---------------------------------------------------------------------------
// #27 — soft acknowledgement modal, amber only, on upload-derived drafts
// ---------------------------------------------------------------------------

export function PublishAckModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const [note, setNote] = useState('');
  const v = FIXTURE_IMPORT;

  return (
    <Modal opened={opened} onClose={onClose} title="Publish version" centered size="lg">
      <Stack gap="md">
        {v.verdict === 'amber' && (
          <Paper withBorder p="sm" bg="yellow.0" radius="sm">
            <Group gap="xs" mb={4}>
              <IconAlertTriangle size={15} color="var(--mantine-color-yellow-7)" />
              <Text size="sm" fw={FW.HEADING}>This draft came from an import with fidelity warnings</Text>
            </Group>
            {v.warnings.map((w) => (
              <Text key={w.page} size="xs" c="yellow.8">p.{w.page} — {w.text}</Text>
            ))}
          </Paper>
        )}
        <TextInput
          label="Change note"
          description="Required — specialists choose between versions on this"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          required
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button
            leftSection={<IconCheck size={15} />}
            disabled={!note.trim()}
            onClick={() => { stub('Publish version'); onClose(); }}
          >
            Acknowledge &amp; publish
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
