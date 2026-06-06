'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { IconArrowRight, IconClock, IconFileText } from '@tabler/icons-react';
import { useMutation } from 'convex/react';
import { notifications } from '@mantine/notifications';
import { api } from '../../../../../convex/_generated/api';
import type { Id } from '../../../../../convex/_generated/dataModel';
import type {
  DisputeItemWithRoundState,
  DisputeRoundWithItems,
  DisputeStatus,
} from '@/lib/convex-types';
import { DISPUTE_STATUS_COLORS, getCraInfo } from '@/lib/constants';
import { FW } from '@/theme/ghost-theme';
import type { PrePopulatedData } from './DisputeGenerateModal';

interface ClientDisputesTableProps {
  items: DisputeItemWithRoundState[];
  rounds: DisputeRoundWithItems[];
  onOpenGenerateModal: (data: PrePopulatedData) => void;
}

const STATUS_OPTIONS: { value: DisputeStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'deleted', label: 'Deleted' },
  { value: 'updated', label: 'Updated' },
  { value: 'verified', label: 'Verified' },
];

function formatSchemaGroup(schemaGroup: string) {
  return schemaGroup
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatElapsed(startedAt: number, now: number) {
  const minutes = Math.max(0, Math.floor((now - startedAt) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function ClientDisputesTable({ items, rounds, onOpenGenerateModal }: ClientDisputesTableProps) {
  const updateRoundItemStatus = useMutation(api.clients.updateDisputeRoundItemStatus);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(interval);
  }, []);

  const groupedRounds = useMemo(() => {
    const groups = new Map<string, DisputeRoundWithItems[]>();
    for (const round of rounds) {
      const key = `${round.craTarget}|${round.schemaGroup}`;
      groups.set(key, [...(groups.get(key) ?? []), round]);
    }

    return [...groups.entries()]
      .map(([key, trackRounds]) => {
        const [craTarget, schemaGroup] = key.split('|');
        return {
          key,
          craTarget,
          schemaGroup,
          rounds: trackRounds.sort((a, b) => b.roundNumber - a.roundNumber),
        };
      })
      .sort((a, b) => a.craTarget.localeCompare(b.craTarget) || a.schemaGroup.localeCompare(b.schemaGroup));
  }, [rounds]);

  const handleStatusChange = async (roundItemId: Id<'disputeRoundItems'>, status: DisputeStatus) => {
    try {
      await updateRoundItemStatus({ roundItemId, status });
      notifications.show({
        title: 'Status Updated',
        message: `Round item marked ${status}.`,
        color: 'green',
      });
    } catch {
      notifications.show({
        title: 'Error',
        message: 'Failed to update round item status.',
        color: 'red',
      });
    }
  };

  if (rounds.length === 0) {
    return (
      <Paper withBorder radius="sm" p="xl">
        <Stack align="center" gap="sm">
          <ThemeIcon variant="light" size="xl" radius="xl">
            <IconFileText size={24} />
          </ThemeIcon>
          <Text fw={FW.HEADING}>No dispute rounds yet</Text>
          <Text c="dimmed" size="sm" ta="center">
            Generate the first letter to start Round 1 for this client.
          </Text>
        </Stack>
      </Paper>
    );
  }

  return (
    <Stack gap="lg">
      {groupedRounds.map((track) => {
        const cra = getCraInfo(track.craTarget);
        const latestRound = track.rounds[0];
        const pendingCount = latestRound.pendingCount;
        const canStartNextRound = latestRound.isClosed && latestRound.hasVerifiedItems;
        const verifiedItems = latestRound.items.filter((item) => item.status === 'verified');
        const startDisabled = pendingCount > 0 || verifiedItems.length === 0;
        const startTooltip = pendingCount > 0
          ? `(${pendingCount}) accounts still pending`
          : verifiedItems.length === 0
            ? 'No verified accounts to carry over'
            : 'Start next round';

        return (
          <Paper key={track.key} withBorder radius="sm" p="md">
            <Stack gap="md">
              <Group justify="space-between" align="flex-start">
                <Group gap="sm">
                  <Badge variant="light" color={cra.color}>{cra.label}</Badge>
                  <Text fw={FW.HEADING}>{formatSchemaGroup(track.schemaGroup)}</Text>
                  <Badge color={latestRound.isClosed ? 'gray' : 'blue'} variant="light">
                    Round {latestRound.roundNumber}
                  </Badge>
                  {latestRound.isClosed && (
                    <Badge color="green" variant="light">Closed</Badge>
                  )}
                </Group>

                <Group gap="sm">
                  <Group gap={6}>
                    <IconClock size={14} />
                    <Text size="sm" c="dimmed">
                      {formatElapsed(latestRound.startedAt, now)}
                    </Text>
                  </Group>
                  {(latestRound.hasVerifiedItems || pendingCount > 0) && (
                    <Tooltip label={startTooltip} withArrow disabled={!startDisabled}>
                      <Button
                        size="xs"
                        variant={canStartNextRound ? 'filled' : 'light'}
                        rightSection={<IconArrowRight size={14} />}
                        disabled={startDisabled}
                        onClick={() => onOpenGenerateModal({
                          disputeType: verifiedItems[0]?.disputeItem.disputeType ?? items[0]?.disputeType ?? '',
                          craTargets: [latestRound.craTarget],
                          items: verifiedItems.map((roundItem) => ({
                            ...roundItem.disputeItem,
                            currentRound: latestRound.roundNumber,
                            status: roundItem.status,
                            roundItemId: roundItem._id,
                          })),
                          currentRound: latestRound.roundNumber + 1,
                          sourceRoundId: latestRound._id,
                          schemaGroup: latestRound.schemaGroup,
                        })}
                      >
                        Start Next Round
                      </Button>
                    </Tooltip>
                  )}
                </Group>
              </Group>

              <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
                {STATUS_OPTIONS.map((status) => (
                  <Paper key={status.value} withBorder radius="sm" p="xs">
                    <Text size="xs" c="dimmed">{status.label}</Text>
                    <Text fw={FW.HEADING}>{latestRound.statusCounts[status.value]}</Text>
                  </Paper>
                ))}
              </SimpleGrid>

              {track.rounds.map((round) => (
                <Paper
                  key={round._id}
                  withBorder
                  radius="sm"
                  p="sm"
                  bg={round.isClosed ? 'var(--bg-inset)' : undefined}
                >
                  <Stack gap="xs">
                    <Group justify="space-between">
                      <Group gap="xs">
                        <Text fw={FW.BODY} size="sm">Round {round.roundNumber}</Text>
                        <Badge size="xs" color={round.isClosed ? 'gray' : 'blue'} variant="light">
                          {round.isClosed ? 'Closed' : 'Open'}
                        </Badge>
                      </Group>
                      <Text size="xs" c="dimmed">
                        {formatElapsed(round.startedAt, now)} elapsed
                      </Text>
                    </Group>

                    <Table horizontalSpacing="sm" verticalSpacing="xs" withRowBorders={false}>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>Creditor</Table.Th>
                          <Table.Th>Dispute Type</Table.Th>
                          <Table.Th>Account</Table.Th>
                          <Table.Th>Status</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {round.items.map((roundItem) => (
                          <Table.Tr key={roundItem._id}>
                            <Table.Td>
                              <Text size="sm">{roundItem.disputeItem.creditorName ?? '-'}</Text>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm">{roundItem.disputeItem.disputeType}</Text>
                            </Table.Td>
                            <Table.Td>
                              <Text size="sm" c="dimmed" ff="monospace">
                                {roundItem.disputeItem.accountNumber ?? '-'}
                              </Text>
                            </Table.Td>
                            <Table.Td>
                              <Select
                                size="xs"
                                value={roundItem.status}
                                data={STATUS_OPTIONS}
                                onChange={(value) => value && handleStatusChange(roundItem._id, value as DisputeStatus)}
                                leftSection={
                                  <ThemeIcon
                                    color={DISPUTE_STATUS_COLORS[roundItem.status] ?? 'gray'}
                                    variant="filled"
                                    size={8}
                                    radius="xl"
                                  />
                                }
                                w={150}
                              />
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}
