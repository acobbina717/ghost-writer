'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ActionIcon,
  Badge,
  Box,
  Collapse,
  Grid,
  ScrollArea,
  SegmentedControl,
  Stack,
  Title,
  Text,
  TextInput,
  Tooltip,
  MultiSelect,
  NumberInput,
  Button,
  Group,
  Modal,
  Paper,
  Select,
} from '@mantine/core';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconArrowLeft, IconCheck, IconDeviceFloppy, IconFlask, IconEdit, IconEye, IconSunglasses, IconTags, IconChevronDown, IconChevronUp, IconUpload } from '@tabler/icons-react';
import { useMutation, useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { TiptapEditor, SmartTagsSidebar } from '@/components/TiptapEditor';
import { LAYOUT, Z, FW } from '@/theme/ghost-theme';
import type { LetterWithContent } from '@/lib/convex-types';
import { hydrateTemplate, findUnresolvedTags } from '@/lib/hydrateTemplate';
import { wrapHtmlForPreview } from '@/lib/pdf-utils';
import {
  DISPUTE_TYPES,
  DISPUTE_ITEM_SCHEMAS,
  getSchemaGroupName,
} from '../../../convex/constants';
import { CRA_OPTIONS } from '@/lib/constants';
import { buildSampleData } from '@/lib/utils';
import { useEyeComfort } from '@/hooks/useEyeComfort';
import { IframePreview } from '@/components/IframePreview';
import type { Editor } from '@tiptap/react';

function getFilteredDisputeTypes(selected: string[]): string[] {
  if (selected.length === 0) return [...DISPUTE_TYPES];
  const group = getSchemaGroupName(selected[0]);
  if (!group) return [...DISPUTE_TYPES];
  const schema = DISPUTE_ITEM_SCHEMAS.find(s => s.group === group);
  return schema ? schema.types : [...DISPUTE_TYPES];
}

interface LetterFormProps {
  mode: 'create' | 'edit';
  letter?: LetterWithContent;
  /** PROTOTYPE ONLY (#21) — rendered inside Letter Settings. Remove with the prototype. */
  prototypeSettingsSlot?: React.ReactNode;
  /** PROTOTYPE ONLY (#21) — rendered over the empty canvas. Remove with the prototype. */
  prototypeCanvasOverlay?: React.ReactNode;
  /** PROTOTYPE ONLY (#21) — pushes imported HTML into the canvas. Remove with the prototype. */
  prototypeSeedContent?: string | null;
  /** PROTOTYPE ONLY (#21) — lets a variant dismiss its overlay once typing starts. */
  prototypeOnContentChange?: (html: string) => void;
  /** PROTOTYPE ONLY (#33) — settings answered on the base screen, carried into the editor. */
  prototypeSeedSettings?: {
    title: string;
    disputeTypes: string[];
    applicableCRAs: string[];
    maxDisputeItems: number | undefined;
  };
}

export function LetterForm({
  mode,
  letter,
  prototypeSettingsSlot,
  prototypeCanvasOverlay,
  prototypeSeedContent,
  prototypeOnContentChange,
  prototypeSeedSettings,
}: LetterFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const createLetter = useMutation(api.letters.createLetter);
  const updateLetter = useMutation(api.letters.updateLetter);
  const publishLetterDraft = useMutation(api.letters.publishLetterDraft);
  const unpublishLetterVersion = useMutation(api.letters.unpublishLetterVersion);
  const letterVersions = useQuery(
    api.letters.getLetterVersions,
    mode === 'edit' && letter ? { letterId: letter._id as Id<"letters"> } : 'skip',
  );

  // Form state
  const [title, setTitle] = useState(prototypeSeedSettings?.title || letter?.title || '');
  const [content, setContent] = useState(letter?.content || '');
  const [disputeTypes, setDisputeTypes] = useState<string[]>(
    prototypeSeedSettings?.disputeTypes ?? ((letter?.disputeTypes as string[]) || [])
  );
  const [applicableCRAs, setApplicableCRAs] = useState<string[]>(
    prototypeSeedSettings?.applicableCRAs ?? ((letter?.applicableCRAs as string[]) || [])
  );
  const [maxDisputeItems, setMaxDisputeItems] = useState<number | undefined>(
    prototypeSeedSettings?.maxDisputeItems ?? (letter?.maxDisputeItems as number | undefined) ?? undefined
  );
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState(() => getDraftSnapshot({
    title: letter?.title || '',
    content: letter?.content || '',
    disputeTypes: (letter?.disputeTypes as string[]) || [],
    applicableCRAs: (letter?.applicableCRAs as string[]) || [],
    maxDisputeItems: (letter?.maxDisputeItems as number | undefined) ?? undefined,
  }));
  const [diffOpened, { open: openDiff, close: closeDiff }] = useDisclosure(false);
  const [newVersionPromptOpened, { open: openNewVersionPrompt, close: closeNewVersionPrompt }] = useDisclosure(false);
  const [leftVersionId, setLeftVersionId] = useState<string | null>(null);
  const [rightVersionId, setRightVersionId] = useState<string | null>(null);

  // Editor instance ref for SmartTagsSidebar
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const handleEditorReady = useCallback((editor: Editor | null) => {
    setEditorInstance(editor);
  }, []);

  // Filtered dispute type options based on schema group enforcement
  const filteredDisputeTypes = useMemo(
    () => getFilteredDisputeTypes(disputeTypes),
    [disputeTypes],
  );

  const handleDisputeTypesChange = (values: string[]) => {
    // If removing types, just update
    if (values.length <= disputeTypes.length) {
      setDisputeTypes(values);
      return;
    }
    // When adding a new type, filter might restrict options — just set directly
    setDisputeTypes(values);
  };

  const { dimPreview, toggle: toggleEyeComfort, filterStyle: eyeComfortFilter } = useEyeComfort();
  const livePreviewHtml = useLivePreview(content, disputeTypes);
  const currentSnapshot = getDraftSnapshot({ title, content, disputeTypes, applicableCRAs, maxDisputeItems });
  const hasUnsavedChanges = currentSnapshot !== lastSavedSnapshot;
  const publishedVersions = useMemo(
    () => (letterVersions ?? []).filter((version) => version.status === 'published'),
    [letterVersions],
  );
  const versionOptions = useMemo(
    () => publishedVersions.map((version) => ({
      value: version._id,
      label: `v${version.versionNumber}`,
    })),
    [publishedVersions],
  );
  const leftVersion = publishedVersions.find((version) => version._id === leftVersionId) ?? publishedVersions[0];
  const rightVersion = publishedVersions.find((version) => version._id === rightVersionId) ?? publishedVersions[publishedVersions.length - 1];
  const diffSegments = useMemo(
    () => buildWordDiff(stripHtml(leftVersion?.content ?? ''), stripHtml(rightVersion?.content ?? '')),
    [leftVersion?.content, rightVersion?.content],
  );
  const isDesktop = useMediaQuery('(min-width: 75em)') ?? true;
  const [mobileView, setMobileView] = useState<string>('editor');

  // Responsive breakpoints for smart tags gutter
  const isWide = useMediaQuery('(min-width: 1440px)');
  const isMedium = useMediaQuery('(min-width: 1280px) and (max-width: 1439px)');
  // Below 1280px = narrow (horizontal strip below toolbar)
  const isNarrow = !isWide && !isMedium;

  // Collapse state for horizontal tags strip on narrow screens
  const [tagsExpanded, { toggle: toggleTags }] = useDisclosure(false);

  useEffect(() => {
    if (publishedVersions.length > 0) {
      setLeftVersionId((current) => current ?? publishedVersions[0]._id);
      setRightVersionId((current) => current ?? publishedVersions[publishedVersions.length - 1]._id);
    }
  }, [publishedVersions]);

  // PROTOTYPE ONLY (#21) — seed the canvas from a fake import.
  useEffect(() => {
    if (prototypeSeedContent) setContent(prototypeSeedContent);
  }, [prototypeSeedContent]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleTestGeneration = () => {
    if (!content.trim() || content === '<p></p>') {
      notifications.show({ title: 'No Content', message: 'Add content to the letter before testing.', color: 'yellow' });
      return;
    }

    const sampleData = buildSampleData(disputeTypes);
    const hydrated = hydrateTemplate(content, sampleData);
    const unresolved = findUnresolvedTags(hydrated);

    if (unresolved.length === 0) {
      notifications.show({
        title: 'Test Passed',
        message: 'All tags resolved successfully with sample data.',
        color: 'green',
        icon: <IconCheck size={16} />,
      });
    } else {
      notifications.show({
        title: 'Unresolved Tags Found',
        message: `The following tags were not resolved: ${unresolved.map(t => `{{${t}}}`).join(', ')}`,
        color: 'yellow',
        autoClose: 8000,
      });
    }
  };

  const validateSettings = (requireContent: boolean) => {
    if (!title.trim()) {
      notifications.show({ title: 'Validation Error', message: 'Please enter a title for the letter.', color: 'red' });
      return false;
    }
    if (requireContent && (!content.trim() || content === '<p></p>')) {
      notifications.show({ title: 'Validation Error', message: 'Please enter content for the letter.', color: 'red' });
      return false;
    }
    if (disputeTypes.length === 0) {
      notifications.show({ title: 'Validation Error', message: 'Please select at least one dispute type.', color: 'red' });
      return false;
    }
    if (applicableCRAs.length === 0) {
      notifications.show({ title: 'Validation Error', message: 'Please select at least one CRA.', color: 'red' });
      return false;
    }
    return true;
  };

  const saveDraft = async () => {
    if (!validateSettings(false)) return null;
    setIsSubmitting(true);

    try {
      const letterData = {
        title: title.trim(),
        content,
        disputeTypes,
        applicableCRAs,
        maxDisputeItems: maxDisputeItems ?? undefined,
      };

      if (mode === 'create') {
        const createdLetter = await createLetter(letterData);
        setLastSavedSnapshot(getDraftSnapshot(letterData));
        notifications.show({ title: 'Draft Saved', message: `"${title}" has been saved as a draft.`, color: 'green' });
        return createdLetter?._id as Id<"letters"> | undefined;
      } else if (letter) {
        await updateLetter({ ...letterData, id: letter._id as Id<"letters"> });
        setLastSavedSnapshot(getDraftSnapshot(letterData));
        notifications.show({ title: 'Draft Saved', message: `"${title}" has been saved as a draft.`, color: 'green' });
        return letter._id as Id<"letters">;
      }
      return null;
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to save draft',
        color: 'red',
      });
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    const savedId = await saveDraft();
    if (mode === 'create' && savedId) {
      router.push(`/admin/letters/${savedId}`);
    }
  };

  const handlePublish = async () => {
    if (!validateSettings(true)) return;

    setIsSubmitting(true);
    try {
      const letterData = {
        title: title.trim(),
        content,
        disputeTypes,
        applicableCRAs,
        maxDisputeItems: maxDisputeItems ?? undefined,
      };
      const targetId = mode === 'create'
        ? (await createLetter(letterData))?._id as Id<"letters"> | undefined
        : letter?._id as Id<"letters"> | undefined;
      if (!targetId) throw new Error('Letter not found');
      if (mode === 'edit') {
        await updateLetter({ ...letterData, id: targetId });
      }
      const publishedVersion = await publishLetterDraft({ id: targetId });
      notifications.show({
        title: 'Version Published',
        message: `"${title}" v${publishedVersion?.versionNumber ?? ''} is now available to specialists.`,
        color: 'green',
      });
      const blankSnapshot = getDraftSnapshot({ ...letterData, content: '' });
      setContent('');
      setLastSavedSnapshot(blankSnapshot);
      if (mode === 'create') {
        router.push(`/admin/letters/${targetId}`);
      }
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to publish version',
        color: 'red',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnpublish = async (versionId: Id<"letterVersions">, versionContent: string) => {
    try {
      await unpublishLetterVersion({ versionId });
      const nextSnapshot = getDraftSnapshot({ title, content: versionContent, disputeTypes, applicableCRAs, maxDisputeItems });
      setContent(versionContent);
      setLastSavedSnapshot(nextSnapshot);
      notifications.show({ title: 'Version Unpublished', message: 'The version is back in draft editing.', color: 'green' });
    } catch (error) {
      notifications.show({
        title: 'Cannot Unpublish',
        message: error instanceof Error ? error.message : 'Failed to unpublish version',
        color: 'red',
        autoClose: 9000,
      });
    }
  };

  const handleCancel = () => {
    if (hasUnsavedChanges && !confirm('You have unsaved draft changes. Leave without saving?')) return;
    router.push('/admin/letters');
  };

  const startBlankVersion = () => {
    setContent('');
    closeNewVersionPrompt();
  };

  const handleCreateNewVersion = () => {
    if (publishedVersions.length > 0) {
      openNewVersionPrompt();
    } else {
      startBlankVersion();
    }
  };

  return (
    <Stack gap="xl" h="calc(100vh - 120px)">
      {/* Header */}
      <Group justify="space-between">
        <div>
          <Title order={1} mb="xs">
            {mode === 'create' ? 'Create New Letter' : 'Edit Letter'}
          </Title>
          <Text c="dimmed" size="sm">
            {mode === 'create'
              ? 'Create a new dispute letter template with smart tags.'
              : 'Update the letter template content and settings.'}
          </Text>
        </div>
        <Group>
          <Button
            variant="subtle"
            leftSection={<IconArrowLeft size={16} />}
            onClick={handleCancel}
          >
            Cancel
          </Button>
          {mode === 'edit' && (
            <>
              <Button variant="light" leftSection={<IconEdit size={16} />} onClick={handleCreateNewVersion}>
                Create New Version
              </Button>
              <Button variant="light" leftSection={<IconEye size={16} />} onClick={openDiff} disabled={publishedVersions.length < 2}>
                Compare Versions
              </Button>
            </>
          )}
          <Button
            variant="light"
            leftSection={<IconFlask size={16} />}
            onClick={handleTestGeneration}
          >
            Test Generation
          </Button>
          <Button
            variant="light"
            leftSection={<IconDeviceFloppy size={16} />}
            loading={isSubmitting}
            onClick={handleSaveDraft}
          >
            Save Draft
          </Button>
          <Button
            leftSection={<IconUpload size={16} />}
            loading={isSubmitting}
            onClick={handlePublish}
          >
            Publish Version
          </Button>
        </Group>
      </Group>

      {/* Letter Settings — compact config header above the desk */}
      <Paper withBorder p="lg">
        <Title order={3} mb="md">Letter Settings</Title>
        <Stack gap="md">
          {/* PROTOTYPE ONLY (#21) */}
          {prototypeSettingsSlot}
          <TextInput
            label="Title"
            placeholder="e.g., Medical Debt Dispute Letter"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Group grow align="flex-start">
            <MultiSelect
              label="Dispute Types"
              placeholder="Select dispute types"
              data={filteredDisputeTypes}
              value={disputeTypes}
              onChange={handleDisputeTypesChange}
              required
            />
            <MultiSelect
              label="Applicable CRAs"
              placeholder="Select CRAs"
              data={CRA_OPTIONS}
              value={applicableCRAs}
              onChange={setApplicableCRAs}
              required
            />
          </Group>
          <NumberInput
            label="Max Dispute Items Per Letter"
            description="Limit how many items can be included per CRA."
            placeholder="No limit"
            value={maxDisputeItems ?? ''}
            onChange={(val) => setMaxDisputeItems(val === '' ? undefined : Number(val))}
            min={1}
            max={20}
            w={280}
          />
          {mode === 'edit' && (
            <Stack gap="xs">
              <Text fw={FW.HEADING} size="sm">Published Versions</Text>
              {publishedVersions.length === 0 ? (
                <Text size="sm" c="dimmed">No published versions yet.</Text>
              ) : (
                <Group gap="xs">
                  {publishedVersions.map((version) => (
                    <Badge
                      key={version._id}
                      variant="light"
                      rightSection={
                        <button
                          type="button"
                          onClick={() => handleUnpublish(version._id as Id<"letterVersions">, version.content)}
                          style={{
                            border: 0,
                            background: 'transparent',
                            cursor: 'pointer',
                            padding: 0,
                            color: 'inherit',
                            font: 'inherit',
                          }}
                        >
                          Unpublish
                        </button>
                      }
                    >
                      v{version.versionNumber}
                    </Badge>
                  ))}
                </Group>
              )}
            </Stack>
          )}
        </Stack>
      </Paper>

      {/* Desk layout: Editor (with gutter tags) + Preview */}
      <Grid style={{ flex: 1, minHeight: 0, paddingBottom: isDesktop ? undefined : LAYOUT.MOBILE_NAV_HEIGHT }}>
        {/* LEFT: Desk area (smart tags gutter + paper) */}
        <Grid.Col
          span={{ base: 12, lg: 7 }}
          h="100%"
          style={{ display: isDesktop || mobileView === 'editor' ? undefined : 'none' }}
        >
          <ScrollArea h="100%" type="auto" offsetScrollbars>
            <Stack gap={0} pb="xl">
              {/* Narrow screens: collapsible horizontal smart tags strip */}
              {isNarrow && (
                <Paper withBorder mb="sm" radius="sm">
                  <Button
                    variant="subtle"
                    fullWidth
                    size="compact-sm"
                    onClick={toggleTags}
                    leftSection={<IconTags size={14} />}
                    rightSection={tagsExpanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                    justify="space-between"
                    styles={{ inner: { justifyContent: 'space-between' }, label: { fontWeight: FW.BODY } }}
                  >
                    Smart Tags
                  </Button>
                  <Collapse expanded={tagsExpanded}>
                    <SmartTagsSidebar
                      editor={editorInstance}
                      disputeTypes={disputeTypes}
                      displayMode="horizontal"
                    />
                  </Collapse>
                </Paper>
              )}

              {/* The Desk: flex layout with gutter + paper */}
              <Group gap="md" align="flex-start" wrap="nowrap" justify="center">
                {/* Wide screens: full sidebar gutter */}
                {isWide && (
                  <Box style={{ width: LAYOUT.GUTTER_WIDE, flexShrink: 0, position: 'sticky', top: 16 }}>
                    <SmartTagsSidebar
                      editor={editorInstance}
                      disputeTypes={disputeTypes}
                      displayMode="full"
                    />
                  </Box>
                )}

                {/* Medium screens: icon-only gutter */}
                {isMedium && (
                  <Box style={{ width: LAYOUT.GUTTER_MEDIUM, flexShrink: 0, position: 'sticky', top: 16 }}>
                    <Paper withBorder p={4} radius="sm">
                      <SmartTagsSidebar
                        editor={editorInstance}
                        disputeTypes={disputeTypes}
                        displayMode="iconOnly"
                      />
                    </Paper>
                  </Box>
                )}

                {/* The Paper — centered white sheet */}
                <Paper
                  shadow="sm"
                  p="xl"
                  style={{
                    maxWidth: LAYOUT.PAPER_MAX_WIDTH,
                    width: '100%',
                    backgroundColor: 'var(--bg-surface)',
                    position: 'relative',
                  }}
                >
                  {/* PROTOTYPE ONLY (#21) — the empty-canvas chooser */}
                  {prototypeCanvasOverlay}
                  <TiptapEditor
                    content={content}
                    onChange={(html) => {
                      setContent(html);
                      prototypeOnContentChange?.(html);
                    }}
                    placeholder="Start writing your dispute letter template..."
                    disputeTypes={disputeTypes}
                    hideSidebar
                    onEditorReady={handleEditorReady}
                  />
                </Paper>
              </Group>
            </Stack>
          </ScrollArea>
        </Grid.Col>

        {/* RIGHT: Live Sample Preview */}
        <Grid.Col
          span={{ base: 12, lg: 5 }}
          h="100%"
          style={{ display: isDesktop || mobileView === 'preview' ? undefined : 'none' }}
        >
          <Stack h="100%" gap="md">
            <Group justify="space-between" align="center">
              <Text fw={FW.HEADING} size="sm" tt="uppercase" style={{ letterSpacing: 'var(--ls-wide)' }} c="dimmed">
                LIVE SAMPLE PREVIEW
              </Text>
              <Group gap="sm">
                <Tooltip label="Eye Comfort" withArrow>
                  <ActionIcon
                    variant={dimPreview ? 'filled' : 'subtle'}
                    color={dimPreview ? 'yellow.6' : 'gray'}
                    size="sm"
                    onClick={toggleEyeComfort}
                    aria-label="Toggle eye comfort mode"
                  >
                    <IconSunglasses size={16} />
                  </ActionIcon>
                </Tooltip>
                <Badge variant="dot" color="action">Template Preview</Badge>
              </Group>
            </Group>

            <IframePreview
              html={livePreviewHtml}
              dimPreview={dimPreview}
              eyeComfortFilter={eyeComfortFilter}
              title="Letter preview"
              watermark="SAMPLE TEMPLATE"
            />
          </Stack>
        </Grid.Col>
      </Grid>

      {/* Sticky bottom toggle for mobile */}
      {!isDesktop && (
        <Paper
          p="sm"
          withBorder
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: Z.MOBILE_NAV,
            borderLeft: 0,
            borderRight: 0,
            borderBottom: 0,
          }}
        >
          <SegmentedControl
            value={mobileView}
            onChange={setMobileView}
            data={[
              { value: 'editor', label: <Group gap={6} justify="center"><IconEdit size={16} /> Editor</Group> },
              { value: 'preview', label: <Group gap={6} justify="center"><IconEye size={16} /> Preview</Group> },
            ]}
            fullWidth
          />
        </Paper>
      )}

      <Modal opened={newVersionPromptOpened} onClose={closeNewVersionPrompt} title="Create New Version" centered>
        <Stack gap="md">
          <Text size="sm">Start blank, or review prior versions first.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={startBlankVersion}>Skip, start blank</Button>
            <Button onClick={() => { closeNewVersionPrompt(); openDiff(); setContent(''); }}>Review Diff</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={diffOpened} onClose={closeDiff} title="Compare versions" fullScreen>
        <Stack gap="md">
          <Group>
            <Select
              label="From"
              data={versionOptions}
              value={leftVersion?._id ?? null}
              onChange={setLeftVersionId}
              style={{ width: 160 }}
            />
            <Select
              label="To"
              data={versionOptions}
              value={rightVersion?._id ?? null}
              onChange={setRightVersionId}
              style={{ width: 160 }}
            />
          </Group>
          <Paper withBorder p="lg" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
            {diffSegments.map((segment, index) => (
              <Text
                key={`${segment.value}-${index}`}
                span
                c={segment.type === 'removed' ? 'red' : segment.type === 'added' ? 'green' : undefined}
                bg={segment.type === 'removed' ? 'red.0' : segment.type === 'added' ? 'green.0' : undefined}
                td={segment.type === 'removed' ? 'line-through' : undefined}
                mx={2}
              >
                {segment.type === 'removed' ? '- ' : segment.type === 'added' ? '+ ' : ''}{segment.value}
              </Text>
            ))}
          </Paper>
        </Stack>
      </Modal>
    </Stack>
  );
}

// Helper outside component
function useLivePreview(content: string, disputeTypes: string[]) {
  return useMemo(() => {
    if (!content) return '';
    const sampleData = buildSampleData(disputeTypes);
    const hydrated = hydrateTemplate(content, sampleData);
    return wrapHtmlForPreview(hydrated, true);
  }, [content, disputeTypes]);
}

function getDraftSnapshot(data: {
  title: string;
  content: string;
  disputeTypes: string[];
  applicableCRAs: string[];
  maxDisputeItems?: number;
}) {
  return JSON.stringify({
    title: data.title,
    content: data.content,
    disputeTypes: [...data.disputeTypes].sort(),
    applicableCRAs: [...data.applicableCRAs].sort(),
    maxDisputeItems: data.maxDisputeItems ?? null,
  });
}

function stripHtml(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

type DiffSegment = { type: 'same' | 'added' | 'removed'; value: string };

function buildWordDiff(left: string, right: string): DiffSegment[] {
  const a = left.split(/\s+/).filter(Boolean);
  const b = right.split(/\s+/).filter(Boolean);
  const dp = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));

  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const segments: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      segments.push({ type: 'same', value: `${a[i]} ` });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      segments.push({ type: 'removed', value: `${a[i]} ` });
      i++;
    } else {
      segments.push({ type: 'added', value: `${b[j]} ` });
      j++;
    }
  }
  while (i < a.length) segments.push({ type: 'removed', value: `${a[i++]} ` });
  while (j < b.length) segments.push({ type: 'added', value: `${b[j++]} ` });
  return segments;
}
