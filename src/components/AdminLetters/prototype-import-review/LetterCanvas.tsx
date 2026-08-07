'use client';

/**
 * PROTOTYPE ONLY (#25) — the imported letter rendered as a page of paper.
 * Stands in for the Tiptap canvas: same white sheet, same width, but static,
 * so the variants can decorate detections without fighting ProseMirror.
 * Never merge to main.
 */

import { Fragment } from 'react';
import { Box, Paper, Table, Text } from '@mantine/core';
import { LAYOUT } from '@/theme/ghost-theme';
import {
  DOCUMENT,
  DETECTIONS,
  STATUS_COLOR,
  type DocBlock,
  type Detection,
} from './fixture';

interface LetterCanvasProps {
  /** Decorate detections inline. When false the letter renders as plain text. */
  highlight: boolean;
  /** The detection currently being worked, if any — gets a ring. */
  activeId?: string | null;
  onMarkerClick?: (detection: Detection) => void;
  /** Rendered immediately above a block, for in-flow fidelity notices. */
  renderBeforeBlock?: (blockIndex: number) => React.ReactNode;
  /** Only these statuses get decorated. Defaults to all. */
  showStatuses?: Detection['status'][];
}

function markerStyle(detection: Detection, active: boolean): React.CSSProperties {
  const color = STATUS_COLOR[detection.status];
  return {
    backgroundColor: `var(--mantine-color-${color}-1)`,
    color: `var(--mantine-color-${color}-9)`,
    borderBottom: `2px solid var(--mantine-color-${color}-5)`,
    borderRadius: 3,
    padding: '1px 3px',
    cursor: 'pointer',
    outline: active ? '2px solid var(--mantine-color-blue-6)' : undefined,
    outlineOffset: 2,
    scrollMarginTop: 120,
  };
}

/** Split a block's text on every detection raw that belongs to it. */
function decorate(
  block: DocBlock,
  blockIndex: number,
  props: LetterCanvasProps,
): React.ReactNode {
  const text = block.text ?? '';
  if (!props.highlight) return text;

  const mine = DETECTIONS.filter(
    (d) =>
      d.block === blockIndex &&
      (!props.showStatuses || props.showStatuses.includes(d.status)),
  );
  if (mine.length === 0) return text;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  // Walk the raws in the order they appear in the text.
  const hits = mine
    .map((d) => ({ d, at: text.indexOf(d.raw) }))
    .filter((h) => h.at >= 0)
    .sort((a, b) => a.at - b.at);

  for (const { d, at } of hits) {
    if (at < cursor) continue; // two detections share a raw; the first wins
    parts.push(text.slice(cursor, at));
    parts.push(
      <span
        key={d.id}
        id={`marker-${d.id}`}
        style={markerStyle(d, props.activeId === d.id)}
        onClick={() => props.onMarkerClick?.(d)}
      >
        {d.raw}
      </span>,
    );
    cursor = at + d.raw.length;
  }
  parts.push(text.slice(cursor));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

export function LetterCanvas(props: LetterCanvasProps) {
  return (
    <Paper
      shadow="sm"
      p="xl"
      style={{
        maxWidth: LAYOUT.PAPER_MAX_WIDTH,
        width: '100%',
        backgroundColor: 'var(--bg-surface)',
      }}
    >
      {DOCUMENT.map((block, index) => (
        <Fragment key={block.id}>
          {props.renderBeforeBlock?.(index)}
          <BlockView block={block} index={index} props={props} />
        </Fragment>
      ))}
    </Paper>
  );
}

function BlockView({
  block,
  index,
  props,
}: {
  block: DocBlock;
  index: number;
  props: LetterCanvasProps;
}) {
  if (block.type === 'spacer') return <Box h={16} />;

  if (block.type === 'table') {
    return (
      <Table withTableBorder withColumnBorders mb="md" fz="sm">
        <Table.Tbody>
          {block.rows?.map((row, r) => (
            <Table.Tr key={r}>
              {row.map((cell, c) => (
                <Table.Td key={c} fw={r === 0 ? 600 : undefined}>
                  {props.highlight
                    ? decorate({ id: `${block.id}-${r}-${c}`, type: 'p', text: cell }, index, props)
                    : cell}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    );
  }

  if (block.type === 'checklist') {
    return (
      <Box mb="md" pl="md">
        {block.items?.map((item) => (
          <Text key={item} size="sm" mb={4}>
            ☐ {item}
          </Text>
        ))}
      </Box>
    );
  }

  return (
    <Text size="sm" mb="sm" style={{ lineHeight: 1.7 }}>
      {decorate(block, index, props)}
    </Text>
  );
}
