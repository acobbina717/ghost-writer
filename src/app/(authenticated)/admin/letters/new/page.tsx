'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#25) — remove with branch `prototype/import-review`.
import { ImportReviewPrototype } from '@/components/AdminLetters/prototype-import-review/ImportReviewPrototype';

function NewLetterPageInner() {
  // PROTOTYPE ONLY (#25) — ?variant=A|B|C swaps in the import-review variants.
  const variant = useSearchParams().get('variant');
  if (variant) return <ImportReviewPrototype />;

  return <LetterForm mode="create" />;
}

export default function NewLetterPage() {
  return (
    <Suspense fallback={null}>
      <NewLetterPageInner />
    </Suspense>
  );
}
