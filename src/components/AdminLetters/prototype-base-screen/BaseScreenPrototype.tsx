'use client';

/**
 * PROTOTYPE ONLY (#33) — "does a new letter and a new version get the same screen?"
 *
 * Three variants on the real `/admin/letters/new` route, switchable via
 * `?variant=`. The `new letter` / `new version` button on the floating bar
 * flips the case — routing already forks the two in production
 * (`/admin/letters/new` vs `/admin/letters/[id]`); the toggle exists so both
 * halves of each variant can be judged side by side without navigating.
 *
 * The fork is the point, so each variant answers it differently:
 *   A — two symmetric screens; the version one just omits the settings block.
 *   B — a screen for a new letter, a menu for a new version. No screen at all.
 *   C — one screen, two beats; the version case has no beat two and falls through.
 *
 * Reuses `../prototype-source-chooser/import-stub` — the file picker, the four
 * file cases, the #30 pre-import interrupt and the three verdicts — rather than
 * rebuilding them, per #33's Notes.
 *
 * Everything is stubbed. No Convex, no mammoth, no unpdf, nothing saves. All
 * sample text is synthetic; no corpus content in this repo, ever.
 *
 * Throwaway. Lives on branch `prototype/base-screen-fork`; never merge to main.
 */

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Button } from '@mantine/core';
import { PrototypeSwitcher } from '@/components/PrototypeSwitcher';
import { VariantA, NAME as NAME_A } from './VariantA';
import { VariantB, NAME as NAME_B } from './VariantB';
import { VariantC, NAME as NAME_C } from './VariantC';

const VARIANTS = [
  { key: 'A', name: NAME_A },
  { key: 'B', name: NAME_B },
  { key: 'C', name: NAME_C },
];

export function BaseScreenPrototype() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const variant = searchParams.get('variant') ?? 'A';
  const ctx = searchParams.get('ctx') === 'version' ? 'version' : 'letter';

  const toggleCtx = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('ctx', ctx === 'version' ? 'letter' : 'version');
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <>
      {/* key forces a clean remount per variant/ctx — no state bleeding between shapes */}
      {variant === 'A' && <VariantA key={`A-${ctx}`} ctx={ctx} />}
      {variant === 'B' && <VariantB key={`B-${ctx}`} ctx={ctx} />}
      {variant === 'C' && <VariantC key={`C-${ctx}`} ctx={ctx} />}
      <PrototypeSwitcher
        variants={VARIANTS}
        current={variant}
        extra={
          <Button size="compact-xs" variant="light" onClick={toggleCtx}>
            {ctx === 'version' ? 'new version' : 'new letter'}
          </Button>
        }
      />
    </>
  );
}
