'use client';

/**
 * PROTOTYPE ONLY (#28) — remove with branch `prototype/authoring-screen`.
 *
 * PLAN: Three structurally different shapes for the admin authoring screen,
 * switchable via `?variant=A|B|C` on the existing `/admin/letters/[id]` route.
 *
 * Hosted on BOTH `/admin/letters/new` and `/admin/letters/[id]`. The edit route is
 * the dense case — `mode="edit"` carries all six of today's header buttons plus
 * published versions — but the database has no letters, so it is unreachable;
 * `/new` is the one that actually opens. A real letter's content and settings seed
 * the local state when there is one; otherwise the synthetic fixture supplies
 * everything, including the version list and the import counts.
 *
 * NOTHING MUTATES. Every action is a stub — no Convex call, no save, no publish.
 *
 * Each variant answers all five of #28's open questions. The scoreboard:
 *
 *                    │ A · The Desk        │ B · The Sequence   │ C · The Inspector
 *   ─────────────────┼─────────────────────┼────────────────────┼──────────────────────
 *   Letter Settings  │ right drawer        │ its own step       │ inspector tab
 *   Live preview     │ on demand (3-way)   │ its own step       │ inspector tab
 *   Tags gutter      │ one rail, hover     │ rail on Write only │ DELETED → tab
 *   Nine actions     │ 2 + overflow menu   │ 1 per step         │ 2 + owned by tabs
 *   One screen?      │ yes                 │ NO — four surfaces │ yes, two zones
 */

import { useState, useMemo } from 'react';
import type { Editor } from '@tiptap/react';
import { useSearchParams } from 'next/navigation';
import { PrototypeSwitcher } from '@/components/PrototypeSwitcher';
import type { LetterWithContent } from '@/lib/convex-types';
import { FIXTURE_CONTENT, FIXTURE_SETTINGS } from './fixture';
import type { Settings } from './shared';
import { VariantA, NAME as NAME_A } from './VariantA';
import { VariantB, NAME as NAME_B } from './VariantB';
import { VariantC, NAME as NAME_C } from './VariantC';

const VARIANTS = [
  { key: 'A', name: NAME_A },
  { key: 'B', name: NAME_B },
  { key: 'C', name: NAME_C },
];

export function AuthoringScreenPrototype({ letter }: { letter?: LetterWithContent }) {
  const variant = useSearchParams().get('variant') ?? 'A';

  const seed = useMemo(() => {
    const realContent = (letter?.content ?? '').trim();
    const hasRealContent = realContent !== '' && realContent !== '<p></p>';
    return {
      content: hasRealContent ? realContent : FIXTURE_CONTENT,
      settings: {
        ...FIXTURE_SETTINGS,
        title: letter?.title || FIXTURE_SETTINGS.title,
        disputeTypes: (letter?.disputeTypes as string[] | undefined)?.length
          ? (letter?.disputeTypes as string[])
          : FIXTURE_SETTINGS.disputeTypes,
        applicableCRAs: (letter?.applicableCRAs as string[] | undefined)?.length
          ? (letter?.applicableCRAs as string[])
          : FIXTURE_SETTINGS.applicableCRAs,
      } as Settings,
    };
  }, [letter]);

  const [content, setContent] = useState(seed.content);
  const [settings, setSettings] = useState<Settings>(seed.settings);
  const [editor, setEditor] = useState<Editor | null>(null);

  const props = {
    content,
    onContentChange: setContent,
    settings,
    onSettingsChange: setSettings,
    editor,
    onEditorReady: setEditor,
  };

  return (
    <>
      {variant === 'A' && <VariantA {...props} />}
      {variant === 'B' && <VariantB {...props} />}
      {variant === 'C' && <VariantC {...props} />}
      <PrototypeSwitcher variants={VARIANTS} current={variant} />
    </>
  );
}
