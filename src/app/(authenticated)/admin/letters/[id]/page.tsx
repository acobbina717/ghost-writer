'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { Center, Loader } from '@mantine/core';
import { useQuery } from 'convex/react';
import { api } from '../../../../../../convex/_generated/api';
import type { Id } from '../../../../../../convex/_generated/dataModel';
import { LetterForm } from '@/components/AdminLetters/LetterForm';
// PROTOTYPE ONLY (#28) — remove with branch `prototype/authoring-screen`.
import { AuthoringScreenPrototype } from '@/components/AdminLetters/prototype-authoring-screen/AuthoringScreenPrototype';

function EditLetterPageInner() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as Id<"letters">;
  // PROTOTYPE ONLY (#28) — ?variant=A|B|C swaps in the authoring-screen variants.
  const variant = useSearchParams().get('variant');

  const letter = useQuery(api.letters.getLetter, { id });

  useEffect(() => {
    if (letter === null) {
      router.push('/admin/letters');
    }
  }, [letter, router]);

  if (letter === undefined || letter === null) {
    return <Center h="50vh"><Loader size="lg" /></Center>;
  }

  if (variant) return <AuthoringScreenPrototype letter={letter} />;

  return <LetterForm mode="edit" letter={letter} />;
}

export default function EditLetterPage() {
  return (
    <Suspense fallback={null}>
      <EditLetterPageInner />
    </Suspense>
  );
}
