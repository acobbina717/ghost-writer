'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#21) — remove with branch `prototype/source-chooser`.
import { SourceChooserPrototype } from '@/components/AdminLetters/prototype-source-chooser/SourceChooserPrototype';

function NewLetterPageInner() {
  // PROTOTYPE ONLY (#21) — ?variant=A|B|C swaps in the source-chooser variants.
  const variant = useSearchParams().get('variant');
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
