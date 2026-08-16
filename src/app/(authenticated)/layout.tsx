'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useConvexAuth, useQuery } from 'convex/react';
import { api } from '../../../convex/_generated/api';
import { Center, Loader } from '@mantine/core';
import { AppShellLayout } from '@/components/AppShell';

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Gate on Convex's auth state, not Clerk's. Clerk's `isLoaded` goes true
  // before Convex has authenticated, and in that window `getCurrentUser`
  // resolves to `null` rather than staying `undefined`. See issue #55.
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.getCurrentUser);

  // Redirect based on user status (only once Convex has an identity)
  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated) {
      router.push('/');
      return;
    }

    if (user === undefined) return;

    if (!user) {
      router.push('/onboarding');
    } else if (user.role === 'pending') {
      router.push('/waiting-room');
    }
  }, [isAuthLoading, isAuthenticated, user, router]);

  // Loading state - wait for Convex auth AND the user query
  if (isAuthLoading || !isAuthenticated || user === undefined) {
    return <Center h="100vh"><Loader size="lg" /></Center>;
  }

  // Don't render children if user is not authorized
  if (!user || user.role === 'pending') {
    return <Center h="100vh"><Loader size="lg" /></Center>;
  }

  return (
    <AppShellLayout userRole={user.role}>
      {children}
    </AppShellLayout>
  );
}
