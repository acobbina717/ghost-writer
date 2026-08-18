'use client';

/**
 * PROTOTYPE ONLY (#32) — the shared "paper": a CSS-drawn checkbox and a renderer
 * for the fixture document.
 *
 * The box follows #31 decision 4 exactly — one rule, `em`-sized so it tracks the
 * surrounding font, with the X *inside* the box rather than beside it. In
 * production this lives once in `LETTER_CSS` and is reached by an allowlisted
 * `class` on `span`; here it is inline styles on a span, because the prototype
 * does not run through `convex/pdf.ts`.
 *
 * Shared by all three variants because it is the letter, not the design under
 * test. Everything around it — the rail, the form, the grouping — is each
 * variant's own and is deliberately not shared.
 */

import type { CSSProperties, ReactNode } from 'react';
import { Box, Table, Text, Title } from '@mantine/core';
import { FW, LAYOUT } from '@/theme/ghost-theme';
import type { Block, BoxDef, LetterFixture } from './fixture';

// ---------------------------------------------------------------------------
// The box itself
// ---------------------------------------------------------------------------

interface LetterBoxProps {
  ticked: boolean;
  /** Admin-pre-ticked boxes are static: the specialist cannot change them (#31 §1). */
  locked?: boolean;
  onClick?: () => void;
  /** Draws attention to a box the surrounding UI is pointing at. */
  highlighted?: boolean;
}

export function LetterBox({ ticked, locked, onClick, highlighted }: LetterBoxProps) {
  const interactive = !!onClick && !locked;
  const style: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '0.95em',
    height: '0.95em',
    border: '0.085em solid currentColor',
    borderRadius: '0.05em',
    lineHeight: 1,
    fontSize: '0.85em',
    fontWeight: FW.HEADING,
    verticalAlign: '-0.06em',
    marginRight: '0.35em',
    cursor: interactive ? 'pointer' : locked ? 'not-allowed' : 'default',
    userSelect: 'none',
    opacity: locked ? 0.75 : 1,
    boxShadow: highlighted ? '0 0 0 3px var(--mantine-color-action-3)' : undefined,
    transition: 'box-shadow 120ms',
  };

  return (
    <span
      style={style}
      onClick={interactive ? onClick : undefined}
      role={interactive ? 'checkbox' : undefined}
      aria-checked={ticked}
      aria-label={locked ? 'set by the template' : undefined}
      title={locked ? 'Set by the template — the specialist cannot change this' : undefined}
    >
      {ticked ? 'X' : ''}
    </span>
  );
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

export interface LetterDocProps {
  fixture: LetterFixture;
  /** Each variant decides what a box looks like in the flow of the text. */
  renderBox: (box: BoxDef) => ReactNode;
  /** Rendered immediately after a box line — variant B hangs a group badge here. */
  renderLineAffix?: (block: Extract<Block, { kind: 'boxLine' }>) => ReactNode;
  /** Optional ref-setter so a variant can scroll a box into view. */
  boxAnchor?: (boxId: string) => ((el: HTMLDivElement | null) => void) | undefined;
  /** Tighter leading and a smaller measure, for when the doc sits in a narrow column. */
  compact?: boolean;
}

export function LetterDoc({ fixture, renderBox, renderLineAffix, boxAnchor, compact }: LetterDocProps) {
  return (
    <Box
      style={{
        maxWidth: compact ? undefined : LAYOUT.PAPER_MAX_WIDTH,
        margin: '0 auto',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: compact ? 13 : 14,
        lineHeight: 1.65,
      }}
    >
      {fixture.blocks.map((block, i) => {
        if (block.kind === 'heading') {
          return (
            <Title key={i} order={4} mt="lg" mb="xs" style={{ fontFamily: 'inherit' }}>
              {block.text}
            </Title>
          );
        }

        if (block.kind === 'para') {
          return (
            <Text key={i} mb="sm" style={{ fontFamily: 'inherit', fontSize: 'inherit', whiteSpace: 'pre-line' }}>
              {block.text}
            </Text>
          );
        }

        if (block.kind === 'table') {
          return (
            <Table key={i} withTableBorder withColumnBorders my="md" fz={compact ? 11 : 12}>
              <Table.Thead>
                <Table.Tr>
                  {block.head.map((h) => (
                    <Table.Th key={h}>{h}</Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {block.rows.map((row, r) => (
                  <Table.Tr key={r}>
                    {row.map((cell, c) => (
                      <Table.Td key={c}>{cell}</Table.Td>
                    ))}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          );
        }

        const anchorId = block.boxes[0]?.id;
        return (
          <div key={i} ref={anchorId ? boxAnchor?.(anchorId) : undefined} style={{ marginBottom: 8 }}>
            <Text component="span" style={{ fontFamily: 'inherit', fontSize: 'inherit' }}>
              {block.lead ? `${block.lead} ` : ''}
              {block.boxes.map((b) => (
                <span key={b.id} style={{ marginRight: '1.4em', whiteSpace: 'nowrap' }}>
                  {renderBox(b)}
                  {b.label}
                </span>
              ))}
              {block.trail ?? ''}
            </Text>
            {renderLineAffix?.(block)}
          </div>
        );
      })}
    </Box>
  );
}
