'use client';

import { Box, Paper, Text } from '@mantine/core';
import { FW } from '@/theme/ghost-theme';

interface IframePreviewProps {
  /** The hydrated HTML content to display */
  html: string;
  /** Whether eye comfort (dimming) is active */
  dimPreview?: boolean;
  /** The CSS filter string for eye comfort */
  eyeComfortFilter?: string;
  /** Accessibility title for the iframe */
  title?: string;
  /** Optional watermark text (e.g., "SAMPLE TEMPLATE") */
  watermark?: string;
  /** Optional placeholder to show when html is empty */
  emptyState?: React.ReactNode;
  /** Optional style overrides for the container */
  style?: React.CSSProperties;
}

/**
 * A standardized iframe preview component for dispute letters.
 * Handles sandboxing, watermarking, and eye-comfort filtering consistently.
 */
export function IframePreview({
  html,
  dimPreview = false,
  eyeComfortFilter = 'none',
  title = 'Letter preview',
  watermark,
  emptyState,
  style,
}: IframePreviewProps) {
  const showIframe = !!html && html !== '';

  return (
    <Paper
      withBorder
      radius="sm"
      style={{
        flex: 1,
        overflow: 'hidden',
        position: 'relative',
        minHeight: 0,
        backgroundColor: dimPreview ? 'var(--bg-inset)' : 'var(--bg-surface)',
        ...style,
      }}
      shadow="sm"
    >
      {!showIframe && emptyState ? (
        emptyState
      ) : (
        <>
          {/* Optional Watermark */}
          {showIframe && watermark && (
            <Box
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%) rotate(-45deg)',
                fontSize: '4rem',
                fontWeight: 900,
                color: 'var(--text-muted)',
                opacity: 0.03,
                pointerEvents: 'none',
                whiteSpace: 'nowrap',
                zIndex: 5,
                userSelect: 'none',
              }}
            >
              {watermark}
            </Box>
          )}

          <iframe
            sandbox=""
            srcDoc={html}
            title={title}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: 'transparent',
              position: 'relative',
              zIndex: 1,
              filter: eyeComfortFilter,
              transition: `filter var(--duration-default) var(--ease-default), background var(--duration-default) var(--ease-default)`,
            }}
          />
        </>
      )}
    </Paper>
  );
}
