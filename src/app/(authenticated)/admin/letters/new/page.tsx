'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#28) — remove with branch `prototype/authoring-screen`.
import { AuthoringScreenPrototype } from '@/components/AdminLetters/prototype-authoring-screen/AuthoringScreenPrototype';

function NewLetterPageInner() {
  // PROTOTYPE ONLY (#28) — ?variant=A|B|C swaps in the authoring-screen variants.
  // Hosted here as well as on `[id]` because the database has no letters, so the
  // edit route is unreachable. The fixture supplies everything the variants need.
  const variant = useSearchParams().get('variant');
  if (variant) return <AuthoringScreenPrototype />;

  return <LetterForm mode="create" />;
}

export default function NewLetterPage() {
  return (
    <Suspense fallback={null}>
      <NewLetterPageInner />
    </Suspense>
  );
}
