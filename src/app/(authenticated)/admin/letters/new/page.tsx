'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#21) — remove with branch `prototype/source-chooser`.
import { SourceChooserPrototype } from '@/components/AdminLetters/prototype-source-chooser/SourceChooserPrototype';
// PROTOTYPE ONLY (#33) — remove with branch `prototype/base-screen-fork`.
import { BaseScreenPrototype } from '@/components/AdminLetters/prototype-base-screen/BaseScreenPrototype';

function NewLetterPageInner() {
  const searchParams = useSearchParams();
  // PROTOTYPE ONLY (#33) — ?p=33&variant=A|B|C swaps in the base-screen fork variants.
  const variant = searchParams.get('variant');
  if (variant && searchParams.get('p') === '33') return <BaseScreenPrototype />;
  // PROTOTYPE ONLY (#21) — ?variant=A|B|C swaps in the source-chooser variants.
  if (variant) return <SourceChooserPrototype />;

  return <LetterForm mode="create" />;
}

export default function NewLetterPage() {
  return (
    <Suspense fallback={null}>
      <NewLetterPageInner />
    </Suspense>
  );
}
