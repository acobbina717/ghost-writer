'use client';

/**
 * PROTOTYPE ONLY (#21) — Variant B: the chooser lives in the empty canvas.
 *
 * The editor loads immediately. While the canvas is empty it *is* the chooser:
 * a centred panel over the paper. Click into the paper (or start typing) and it
 * vanishes. Costs no screen and no layout space.
 */

import { useState } from 'react';
import { Box, Button, Divider, Group, Paper, Stack, Text } from '@mantine/core';
import { IconHistory, IconUpload } from '@tabler/icons-react';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
import {
  FilePickerModal,
  InterruptModal,
  ParsingIndicator,
  VerdictBanner,
  useFakeImport,
} from './import-stub';

export const NAME = 'Chooser in the empty canvas';

export function VariantB({ ctx }: { ctx: 'letter' | 'version' }) {
  const [seed, setSeed] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const { state, openPicker, pick, parse, reset } = useFakeImport(setSeed);

  const showPanel = !dismissed && !seed && state.phase !== 'done';

  const overlay = (
    <>
      {/* The verdict rides at the top of the paper once the import lands. */}
      {state.phase === 'done' && (
        <Box mb="md">
          <VerdictBanner file={state.file} onDismiss={reset} />
        </Box>
      )}

      {showPanel && (
        <Box
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: 96,
            pointerEvents: 'none',
            background: 'linear-gradient(to bottom, var(--bg-surface) 55%, transparent)',
          }}
        >
          <Paper withBorder p="xl" shadow="sm" maw={420} w="100%" style={{ pointerEvents: 'auto' }}>
            {state.phase === 'parsing' ? (
              <ParsingIndicator file={state.file} />
            ) : (
              <Stack gap="md">
                <div>
                  <Text fw={700}>Start from something?</Text>
                  <Text size="sm" c="dimmed">
                    {ctx === 'version'
                      ? 'This version is empty. Bring in a file, or copy the last published version.'
                      : 'Bring in an existing letter, or just start typing.'}
                  </Text>
                </div>
                <Button
                  variant="light"
                  leftSection={<IconUpload size={16} />}
                  onClick={openPicker}
                  fullWidth
                >
                  Upload a Word file or PDF
                </Button>
                <Button
                  variant="light"
                  leftSection={<IconHistory size={16} />}
                  disabled={ctx !== 'version'}
                  onClick={() => setSeed('<p>[Seeded from v3 — prototype stub]</p>')}
                  fullWidth
                >
                  {ctx === 'version' ? 'Start from v3 (last published)' : 'Start from a previous version'}
                </Button>
                <Divider label="or" labelPosition="center" />
                <Group justify="center">
                  <Button variant="subtle" size="compact-sm" onClick={() => setDismissed(true)}>
                    just start typing
                  </Button>
                </Group>
              </Stack>
            )}
          </Paper>
        </Box>
      )}

      <FilePickerModal opened={state.phase === 'picking'} onClose={reset} onPick={pick} />
      <InterruptModal
        file={state.phase === 'interrupt' ? state.file : null}
        onImportAnyway={() => state.phase === 'interrupt' && parse(state.file)}
        onCancel={reset}
      />
    </>
  );

  return (
    <LetterForm
      mode="create"
      prototypeSeedContent={seed}
      prototypeCanvasOverlay={overlay}
      prototypeOnContentChange={() => setDismissed(true)}
    />
  );
}
