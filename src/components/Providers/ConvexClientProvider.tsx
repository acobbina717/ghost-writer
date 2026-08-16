'use client';

import { ConvexProviderWithClerk } from 'convex/react-clerk';
import { useAuth } from '@clerk/nextjs';
import { ConvexReactClient } from 'convex/react';
import { ReactNode } from 'react';

// `expectAuth` holds queries back until the first auth token has been sent.
// Without it the client issues queries before Clerk has loaded, so
// `getCurrentUser` runs with no identity and resolves to `null` — which the
// route gates read as "no such user" and act on. See issue #55.
const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!, {
  expectAuth: true,
});

interface ConvexClientProviderProps {
  children: ReactNode;
}

/**
 * Convex Provider with Clerk Authentication
 * 
 * Replaces TanStack Query with Convex's real-time subscriptions.
 * Automatically syncs Clerk authentication with Convex.
 * 
 * Benefits:
 * - Real-time updates without polling
 * - Automatic cache invalidation
 * - Type-safe queries and mutations
 */
export function ConvexClientProvider({ children }: ConvexClientProviderProps) {
  return (
    <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
      {children}
    </ConvexProviderWithClerk>
  );
}

