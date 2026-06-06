import type { ClientWithDisputes, DisputeItemWithRoundState } from '@/lib/convex-types';


export interface ClientsTableProps {
  clients: ClientWithDisputes[];
  filter?: 'all' | 'pending';
}


export type DisputeItemsCache = Record<
  string,
  { items: DisputeItemWithRoundState[]; loading: boolean }
>;
