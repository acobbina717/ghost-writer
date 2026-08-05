'use client';

/**
 * PROTOTYPE ONLY (issue #21) — shared stubs for the source-chooser variants.
 *
 * Nothing here talks to Convex, mammoth, or unpdf. It fakes the import so the
 * *shape of the flow* can be judged: file pick → (untagged interrupt) → parse →
 * one of the three verdicts decided in #30 (green / amber / red).
 *
 * All sample text is synthetic. No corpus content in this repo, ever.
 */

import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconFileTypeDocx,
  IconFileTypePdf,
  IconTable,
  IconX,
} from '@tabler/icons-react';

export type Verdict = 'green' | 'amber' | 'red';

export interface FakeFile {
  id: string;
  name: string;
  kind: 'docx' | 'pdf';
  /** PDFs only: does the file carry a structure tree (Word Save As → PDF)? */
  tagged?: boolean;
  /** PDFs only: is there a text layer at all? */
  hasTextLayer?: boolean;
  verdict: Verdict;
  /** What the verdict banner says. Green states a fact; amber locates a page and offers a fix. */
  headline: string;
  detail: string;
  /** Amber only — the one-click table-repair scaffold from #30. */
  repair?: string;
}

export const FAKE_FILES: FakeFile[] = [
  {
    id: 'docx',
    name: 'Late Payment Dispute.docx',
    kind: 'docx',
    verdict: 'green',
    headline: 'Imported 1,240 words, 1 table, 19 placeholders.',
    detail: '14 placeholders mapped to smart tags. 5 need a decision in review.',
  },
  {
    id: 'pdf-tagged',
    name: 'Method of Verification.pdf',
    kind: 'pdf',
    tagged: true,
    hasTextLayer: true,
    verdict: 'amber',
    headline: 'Imported, with one table that needs a look.',
    detail: 'Page 2: a borderless table was suspected from the rule grid. Its columns may be wrong.',
    repair: 'Repair table on page 2',
  },
  {
    id: 'pdf-untagged',
    name: 'Round 2 Follow-up (printed).pdf',
    kind: 'pdf',
    tagged: false,
    hasTextLayer: true,
    verdict: 'amber',
    headline: 'Imported in reading order — structure was rebuilt, not read.',
    detail: 'This PDF carries no structure tags, so headings and tables were inferred. Page 1 has a table scaffold waiting for you.',
    repair: 'Repair table on page 1',
  },
  {
    id: 'pdf-scan',
    name: 'Scanned copy.pdf',
    kind: 'pdf',
    tagged: false,
    hasTextLayer: false,
    verdict: 'red',
    headline: 'Nothing to import — this PDF has no text layer.',
    detail: 'It looks like a scan or a photo. Nothing was saved. Upload the Word file, or a PDF exported from Word.',
  },
];

/** Synthetic seeded body — deliberately not a real letter. */
export const SEEDED_HTML = `
<p><strong>[Your Name]</strong><br/>[Street Address]<br/>[City, State ZIP]</p>
<p>[Date]</p>
<p>[Bureau Name]<br/>[Bureau Address]</p>
<p><strong>Re: Dispute of inaccurate information — [INSERT]</strong></p>
<p>To whom it may concern,</p>
<p>I am writing to dispute the following information in my file. The items listed below are inaccurate and I am requesting that they be investigated and corrected.</p>
<p>Account: ____________________ &nbsp;&nbsp; Opened: ____________</p>
<p>Under the Fair Credit Reporting Act, you are required to complete your investigation within 30 days of receiving this notice.</p>
<p>Sincerely,<br/>[Your Name]</p>
`;

export type ImportState =
  | { phase: 'idle' }
  | { phase: 'picking' }
  | { phase: 'interrupt'; file: FakeFile }
  | { phase: 'parsing'; file: FakeFile }
  | { phase: 'done'; file: FakeFile };

/** Drives the whole fake import. Variants render the pieces wherever they like. */
export function useFakeImport(onSeed: (html: string) => void) {
  const [state, setState] = useState<ImportState>({ phase: 'idle' });

  const openPicker = () => setState({ phase: 'picking' });
  const reset = () => setState({ phase: 'idle' });

  const parse = (file: FakeFile) => {
    setState({ phase: 'parsing', file });
    setTimeout(() => {
      setState({ phase: 'done', file });
      // Red persists nothing — no letter record, no blob, no seeded canvas (#30).
      if (file.verdict !== 'red') onSeed(SEEDED_HTML);
    }, 1200);
  };

  const pick = (file: FakeFile) => {
    // #30: an untagged PDF gets a pre-import interrupt, not a refusal.
    if (file.kind === 'pdf' && file.tagged === false && file.hasTextLayer) {
      setState({ phase: 'interrupt', file });
      return;
    }
    parse(file);
  };

  return { state, openPicker, pick, parse, reset };
}

export function FilePickerModal({
  opened,
  onClose,
  onPick,
}: {
  opened: boolean;
  onClose: () => void;
  onPick: (file: FakeFile) => void;
}) {
  return (
    <Modal opened={opened} onClose={onClose} title="Choose a file (prototype — pick a case)" centered>
      <Stack gap="xs">
        {FAKE_FILES.map((file) => (
          <UnstyledButton key={file.id} onClick={() => onPick(file)}>
            <Paper withBorder p="sm">
              <Group gap="sm" wrap="nowrap">
                {file.kind === 'docx' ? <IconFileTypeDocx size={22} /> : <IconFileTypePdf size={22} />}
                <div style={{ flex: 1 }}>
                  <Text size="sm" fw={600}>{file.name}</Text>
                  <Text size="xs" c="dimmed">
                    {file.kind === 'docx'
                      ? 'Word document'
                      : file.hasTextLayer === false
                        ? 'PDF — no text layer'
                        : file.tagged
                          ? 'PDF — exported from Word (tagged)'
                          : 'PDF — printed to PDF (untagged)'}
                  </Text>
                </div>
                <Badge size="sm" color={file.verdict === 'green' ? 'green' : file.verdict === 'amber' ? 'yellow' : 'red'}>
                  {file.verdict}
                </Badge>
              </Group>
            </Paper>
          </UnstyledButton>
        ))}
      </Stack>
    </Modal>
  );
}

/** #30's pre-import interrupt: Import anyway / I'll re-export. Teaches the Save As → PDF habit. */
export function InterruptModal({
  file,
  onImportAnyway,
  onCancel,
}: {
  file: FakeFile | null;
  onImportAnyway: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal opened={!!file} onClose={onCancel} title="This PDF will lose its structure" centered>
      <Stack gap="md">
        <Text size="sm">
          <strong>{file?.name}</strong> was printed to PDF rather than exported from Word, so it carries no
          structure information. Tables and headings will have to be guessed, and you will have more to fix.
        </Text>
        <Text size="sm" c="dimmed">
          If you still have the letter in Word, use <strong>File → Save As → PDF</strong> (not Print → Save as
          PDF) and upload that instead. Or upload the Word file directly.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onCancel}>I&apos;ll re-export</Button>
          <Button onClick={onImportAnyway}>Import anyway</Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/** One contract, three verdicts (#30). */
export function VerdictBanner({ file, onDismiss }: { file: FakeFile; onDismiss: () => void }) {
  const color = file.verdict === 'green' ? 'green' : file.verdict === 'amber' ? 'yellow' : 'red';
  const icon =
    file.verdict === 'green' ? <IconCircleCheck size={18} /> :
    file.verdict === 'amber' ? <IconAlertTriangle size={18} /> :
    <IconX size={18} />;

  return (
    <Alert color={color} icon={icon} title={file.headline} withCloseButton onClose={onDismiss}>
      <Stack gap="sm">
        <Text size="sm">{file.detail}</Text>
        {file.repair && (
          <Group>
            <Button size="xs" variant="light" color={color} leftSection={<IconTable size={14} />}>
              {file.repair}
            </Button>
          </Group>
        )}
        {file.verdict === 'red' && (
          <Text size="xs" c="dimmed">Nothing was saved — no letter, no stored file.</Text>
        )}
      </Stack>
    </Alert>
  );
}

export function ParsingIndicator({ file }: { file: FakeFile }) {
  return (
    <Group gap="sm">
      <Loader size="sm" />
      <Text size="sm">Reading {file.name}…</Text>
    </Group>
  );
}
