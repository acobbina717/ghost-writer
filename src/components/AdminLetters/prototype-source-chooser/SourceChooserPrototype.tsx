'use client';

/**
 * PROTOTYPE ONLY (#21) — "where does the source chooser live?"
 *
 * Three variants of the source chooser, switchable via `?variant=` on the real
 * `/admin/letters/new` route. `?ctx=version` simulates the blank-new-version
 * canvas (routing already forks create vs. new-version — see #21; this only
 * flips the copy and enables the prior-version option).
 *
 * Throwaway. Lives on branch `prototype/source-chooser`; never merge to main.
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

export function SourceChooserPrototype() {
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
