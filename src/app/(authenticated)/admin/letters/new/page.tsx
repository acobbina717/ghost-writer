'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#32) — remove with branch `prototype/checkbox-form`.
import { CheckboxFormPrototype } from '@/components/AdminLetters/prototype-checkbox-form/CheckboxFormPrototype';

function NewLetterPageInner() {
  const searchParams = useSearchParams();
  // PROTOTYPE ONLY (#32) — ?p=32&variant=A|B|C swaps in the checkbox-form variants.
  if (searchParams.get('variant') && searchParams.get('p') === '32') return <CheckboxFormPrototype />;

  return <LetterForm mode="create" />;
}

export default function NewLetterPage() {
  return (
    <Suspense fallback={null}>
      <NewLetterPageInner />
    </Suspense>
  );
}
