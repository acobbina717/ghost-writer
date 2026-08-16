'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useConvexAuth, useQuery } from 'convex/react';
import { Center, Loader } from '@mantine/core';
import { api } from '../../../../convex/_generated/api';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  // Gate on Convex's auth state, not Clerk's — see issue #55 and the matching
  // comment in the parent authenticated layout.
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.getCurrentUser);

  useEffect(() => {
    if (isAuthLoading || !isAuthenticated || user === undefined) return;
    if (!user || user.role !== 'admin') {
      router.replace('/dashboard');
    }
  }, [isAuthLoading, isAuthenticated, user, router]);

  // Show loader while auth loads OR while redirect is in-flight (non-admin)
  if (isAuthLoading || !isAuthenticated || user === undefined || !user || user.role !== 'admin') {
    return <Center h="50vh"><Loader size="lg" /></Center>;
  }

  return <>{children}</>;
}
