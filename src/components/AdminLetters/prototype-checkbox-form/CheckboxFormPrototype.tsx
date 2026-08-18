'use client';

/**
 * PROTOTYPE ONLY (#32) — "what does adding a checkbox look like for the admin,
 * and what does ticking one look like for the specialist?"
 *
 * Three variants on the real `/admin/letters/new` route, switchable via
 * `?p=32&variant=`. Two extra toggles on the floating bar, because the ticket has
 * two surfaces and #31 identified two very different documents:
 *
 *   admin ⇄ specialist   — the two halves of every variant
 *   sheet ⇄ letter       — the 21-box Metro 2 input sheet vs a 3-box prose letter
 *
 * The variants disagree about **where grouping comes from** — #31's deferred
 * item 3, and the only real question left:
 *
 *   A — nowhere. A flat list, disambiguated by showing the line each box sits on.
 *   B — the admin. Named groups with a pick-one / pick-any rule, authored up front.
 *   C — the document. No form and no groups; the specialist ticks in the letter.
 *
 * Everything is stubbed. No Convex, no Tiptap, no mutation, nothing saves; the
 * "editor" is a rendering, not an editor. Every word of the fixture is invented —
 * the corpus is copyrighted client material and this repo is public.
 *
 * Throwaway. Lives on branch `prototype/checkbox-form`; never merge to main.
 */

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Button } from '@mantine/core';
import { PrototypeSwitcher } from '@/components/PrototypeSwitcher';
import { FIXTURES } from './fixture';
import { VariantA, NAME as NAME_A } from './VariantA';
import { VariantB, NAME as NAME_B } from './VariantB';
import { VariantC, NAME as NAME_C } from './VariantC';

const VARIANTS = [
  { key: 'A', name: NAME_A },
  { key: 'B', name: NAME_B },
  { key: 'C', name: NAME_C },
];

export function CheckboxFormPrototype() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const variant = searchParams.get('variant') ?? 'A';
  const surface = searchParams.get('surface') === 'specialist' ? 'specialist' : 'admin';
  const letter = searchParams.get('letter') === 'prose' ? 'prose' : 'metro';
  const fixture = FIXTURES[letter];

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.replace(`${pathname}?${params.toString()}`);
  };

  const props = { fixture, surface } as const;
  // key forces a clean remount — no ticks or labels bleeding between shapes
  const k = `${variant}-${surface}-${letter}`;

  return (
    <>
      {variant === 'A' && <VariantA key={k} {...props} />}
      {variant === 'B' && <VariantB key={k} {...props} />}
      {variant === 'C' && <VariantC key={k} {...props} />}
      <PrototypeSwitcher
        variants={VARIANTS}
        current={variant}
        extra={
          <>
            <Button
              size="compact-xs"
              variant="light"
              onClick={() => setParam('surface', surface === 'admin' ? 'specialist' : 'admin')}
            >
              {surface}
            </Button>
            <Button
              size="compact-xs"
              variant="light"
              color="gray"
              onClick={() => setParam('letter', letter === 'metro' ? 'prose' : 'metro')}
            >
              {letter === 'metro' ? 'input sheet · 21' : 'prose letter · 3'}
            </Button>
          </>
        }
      />
    </>
  );
}
