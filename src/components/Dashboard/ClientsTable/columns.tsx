import type { ColumnDef } from '@tanstack/react-table';
import { Text, ActionIcon, Tooltip, Box, Badge, Anchor, Group } from '@mantine/core';
import { IconChevronRight, IconChevronDown, IconTrash, IconArrowUpRight } from '@tabler/icons-react';
import Link from 'next/link';
import type { ClientWithDisputes } from '@/lib/convex-types';
import { AlertBadge } from './AlertBadge';
import { FW } from '@/theme/ghost-theme';


/**
 * @param onDeleteClick - Callback when delete action is triggered
 * @returns Array of column definitions for TanStack Table
 */

export function createColumns(
  onDeleteClick: (client: ClientWithDisputes) => void,
  now: number,
): ColumnDef<ClientWithDisputes>[] {
  const formatElapsed = (startedAt: number | null) => {
    if (!startedAt) return 'None';
    const minutes = Math.max(0, Math.floor((now - startedAt) / 60000));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
  };

  return [
    // Expand/collapse toggle column
    {
      id: 'expand',
      header: () => null,
      cell: ({ row }) => (
        <ActionIcon
          variant="subtle"
          size="sm"
          onClick={row.getToggleExpandedHandler()}
          style={{ cursor: 'pointer' }}
        >
          {row.getIsExpanded() ? (
            <IconChevronDown size={16} />
          ) : (
            <IconChevronRight size={16} />
          )}
        </ActionIcon>
      ),
      size: 40,
    },

    // Client name with link
    {
      accessorKey: 'name',
      header: 'Client Name',
      enableSorting: true,
      sortingFn: (rowA, rowB) => {
        const a = `${rowA.original.firstName} ${rowA.original.lastName}`.toLowerCase();
        const b = `${rowB.original.firstName} ${rowB.original.lastName}`.toLowerCase();
        return a.localeCompare(b);
      },
      cell: ({ row }) => {
        const client = row.original;
        return (
          <Group gap="xs" wrap="nowrap">
            <Anchor
              component={Link}
              href={`/clients/${client._id}`}
              size="sm"
              fw={FW.BODY}
              onClick={(e) => e.stopPropagation()}
              style={{ textDecoration: 'none' }}
            >
              {client.firstName} {client.lastName}
            </Anchor>
            {client.hasActionableRound && (
              <Tooltip label="Next round ready" withArrow>
                <Badge color="red" variant="light" size="sm" leftSection={<IconArrowUpRight size={12} />}>
                  Action
                </Badge>
              </Tooltip>
            )}
          </Group>
        );
      },
    },

    // Active round elapsed time
    {
      accessorKey: 'oldestOpenRoundStartedAt',
      header: 'Open Round',
      enableSorting: true,
      sortingFn: (rowA, rowB) => {
        const a = rowA.original.oldestOpenRoundStartedAt ?? Number.POSITIVE_INFINITY;
        const b = rowB.original.oldestOpenRoundStartedAt ?? Number.POSITIVE_INFINITY;
        return a - b;
      },
      cell: ({ row }) => {
        const { oldestOpenRoundStartedAt } = row.original;
        return (
          <Badge
            variant="light"
            color={oldestOpenRoundStartedAt ? 'yellow' : 'gray'}
            size="sm"
          >
            {formatElapsed(oldestOpenRoundStartedAt)}
          </Badge>
        );
      },
    },

    // Days active with alert badge
    {
      accessorKey: 'daysActive',
      header: 'Days Active',
      enableSorting: true,
      cell: ({ row }) => {
        const { daysActive, alertLevel } = row.original;
        return (
          <Box style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Text size="sm">{daysActive}</Text>
            <AlertBadge alertLevel={alertLevel} daysActive={daysActive} />
          </Box>
        );
      },
    },

    // Total disputes count
    {
      accessorKey: 'totalDisputes',
      header: 'Total Disputes',
      enableSorting: true,
      cell: ({ getValue }) => (
        <Text size="sm">{getValue() as number}</Text>
      ),
    },

    // Pending disputes with badge
    {
      accessorKey: 'pendingDisputes',
      header: 'Pending Items',
      enableSorting: true,
      cell: ({ getValue }) => {
        const pending = getValue() as number;
        return (
          <Badge variant="light" color={pending > 0 ? 'yellow' : 'gray'} size="sm">
            {pending}
          </Badge>
        );
      },
    },

    // Actions column (delete)
    {
      id: 'actions',
      header: () => null,
      cell: ({ row }) => (
        <Tooltip label="Delete client" withArrow>
          <ActionIcon
            variant="subtle"
            color="red"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteClick(row.original);
            }}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Tooltip>
      ),
      size: 40,
    },
  ];
}
