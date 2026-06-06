'use client';

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Badge,
  Card,
  Center,
  Group,
  Loader,
  Paper,
  RingProgress,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconEdit } from '@tabler/icons-react';
import { useQuery } from 'convex/react';
import { api } from '../../../../../../../convex/_generated/api';
import type { Id } from '../../../../../../../convex/_generated/dataModel';
import { LinkButton } from '@/components/LinkButton';
import { getCraInfo } from '@/lib/constants';
import { formatDate, getSuccessRateColor } from '@/lib/utils';
import { FW } from '@/theme/ghost-theme';

function formatRate(rate: number | null) {
  return rate === null ? 'No data yet' : `${rate}%`;
}

function formatMonth(month: string) {
  const [year, monthIndex] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(
    new Date(year, monthIndex - 1, 1),
  );
}

function RateRing({ rate }: { rate: number | null }) {
  const color = getSuccessRateColor(rate);
  return (
    <RingProgress
      size={88}
      thickness={8}
      roundCaps
      sections={[{ value: rate ?? 0, color }]}
      label={<Text size="sm" fw={FW.HEADING} ta="center">{rate === null ? '—' : `${rate}%`}</Text>}
    />
  );
}

export default function LetterAnalyticsPage() {
  const params = useParams();
  const letterId = params.id as Id<'letters'>;
  const analytics = useQuery(api.letters.getLetterAnalyticsDetail, { letterId });
  const comparisonOptions = useQuery(api.letters.getPublishedLetterComparisonOptions);
  const [leftVersionId, setLeftVersionId] = useState<string | null>(null);
  const [rightVersionId, setRightVersionId] = useState<string | null>(null);

  const effectiveLeftVersionId = leftVersionId ?? comparisonOptions?.[0]?.letterVersionId ?? null;
  const effectiveRightVersionId =
    rightVersionId ?? comparisonOptions?.[1]?.letterVersionId ?? comparisonOptions?.[0]?.letterVersionId ?? null;

  const comparisonData = useMemo(() => {
    if (!comparisonOptions) return { left: null, right: null };
    return {
      left: comparisonOptions.find((option) => option.letterVersionId === effectiveLeftVersionId) ?? null,
      right: comparisonOptions.find((option) => option.letterVersionId === effectiveRightVersionId) ?? null,
    };
  }, [comparisonOptions, effectiveLeftVersionId, effectiveRightVersionId]);

  if (analytics === undefined || comparisonOptions === undefined) {
    return <Center h="50vh"><Loader size="lg" /></Center>;
  }

  return (
    <Stack gap="xl">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={1} mb="xs">{analytics.letter.title}</Title>
          <Text c="dimmed">Version performance, bureau breakdown, and head-to-head comparison.</Text>
        </div>
        <LinkButton href={`/admin/letters/${analytics.letter.id}`} leftSection={<IconEdit size={16} />}>
          Edit Versions
        </LinkButton>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Card withBorder padding="md">
          <Group justify="space-between" align="center">
            <Stack gap={4}>
              <Text size="sm" c="dimmed" fw={FW.BODY}>Overall Success Rate</Text>
              <Text size="xl" fw={FW.HEADING}>{formatRate(analytics.overall.successRate)}</Text>
              <Text size="xs" c="dimmed">
                {analytics.overall.resolvedItemCount > 0
                  ? `${analytics.overall.resolvedItemCount} resolved of ${analytics.overall.totalItemCount} tracked items`
                  : 'Versions with insufficient data are labelled No data yet.'}
              </Text>
            </Stack>
            <RateRing rate={analytics.overall.successRate} />
          </Group>
        </Card>

        <Card withBorder padding="md">
          <Stack gap="sm">
            <Text size="sm" c="dimmed" fw={FW.BODY}>Compare Published Versions</Text>
            <Group grow align="flex-end">
              <Select
                label="Letter A"
                data={comparisonOptions.map((option) => ({
                  value: option.letterVersionId,
                  label: `${option.label} - ${formatRate(option.successRate)}`,
                }))}
                value={effectiveLeftVersionId}
                onChange={setLeftVersionId}
                searchable
              />
              <Select
                label="Letter B"
                data={comparisonOptions.map((option) => ({
                  value: option.letterVersionId,
                  label: `${option.label} - ${formatRate(option.successRate)}`,
                }))}
                value={effectiveRightVersionId}
                onChange={setRightVersionId}
                searchable
              />
            </Group>
            <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
              {[comparisonData.left, comparisonData.right].map((option, index) => (
                <Paper key={index} withBorder p="sm" radius="sm">
                  {option ? (
                    <Group justify="space-between" align="center" wrap="nowrap">
                      <Stack gap={2} style={{ minWidth: 0 }}>
                        <Text size="sm" fw={FW.HEADING} truncate>{option.label}</Text>
                        <Text size="xs" c="dimmed">
                          {option.resolvedItemCount > 0
                            ? `${option.resolvedItemCount} resolved items`
                            : 'Insufficient data'}
                        </Text>
                      </Stack>
                      <Badge variant="light" color={getSuccessRateColor(option.successRate)}>
                        {formatRate(option.successRate)}
                      </Badge>
                    </Group>
                  ) : (
                    <Text size="sm" c="dimmed">Select a published version.</Text>
                  )}
                </Paper>
              ))}
            </SimpleGrid>
          </Stack>
        </Card>
      </SimpleGrid>

      <Stack gap="md">
        <Title order={3}>Success Rate Over Time</Title>
        <Paper withBorder radius="sm">
          <Table.ScrollContainer minWidth={680}>
            <Table horizontalSpacing="md" verticalSpacing="xs">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Version</Table.Th>
                  <Table.Th>Published</Table.Th>
                  <Table.Th>Month</Table.Th>
                  <Table.Th>Success Rate</Table.Th>
                  <Table.Th>Resolved Items</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {analytics.versions.flatMap((version) => {
                  const rows = version.overTime.length > 0
                    ? version.overTime
                    : [{ month: 'No data yet', successRate: null, resolvedItemCount: 0, totalItemCount: 0 }];
                  return rows.map((row) => (
                    <Table.Tr key={`${version.letterVersionId}-${row.month}`}>
                      <Table.Td>
                        <Badge variant="light">v{version.versionNumber}</Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {version.publishedAt ? formatDate(new Date(version.publishedAt)) : '—'}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{row.month === 'No data yet' ? row.month : formatMonth(row.month)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Badge variant="light" color={getSuccessRateColor(row.successRate)}>
                          {formatRate(row.successRate)}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{row.resolvedItemCount}</Text>
                      </Table.Td>
                    </Table.Tr>
                  ));
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      </Stack>

      <Stack gap="md">
        <Title order={3}>CRA Breakdown</Title>
        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
          {analytics.versions.map((version) => (
            <Card key={version.letterVersionId} withBorder padding="md">
              <Group justify="space-between" mb="sm">
                <Text fw={FW.HEADING}>Version {version.versionNumber}</Text>
                <Badge variant="light" color={getSuccessRateColor(version.successRate)}>
                  {formatRate(version.successRate)}
                </Badge>
              </Group>
              {version.craBreakdown.length === 0 ? (
                <Text size="sm" c="dimmed">No data yet</Text>
              ) : (
                <Table horizontalSpacing="xs" verticalSpacing="xs">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>CRA</Table.Th>
                      <Table.Th>Rate</Table.Th>
                      <Table.Th>Outcome Items</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {version.craBreakdown.map((row) => {
                      const cra = getCraInfo(row.cra);
                      return (
                        <Table.Tr key={`${version.letterVersionId}-${row.cra}`}>
                          <Table.Td>
                            <Badge variant="light" color={cra.color}>{cra.label}</Badge>
                          </Table.Td>
                          <Table.Td>
                            <Badge variant="light" color={getSuccessRateColor(row.successRate)}>
                              {formatRate(row.successRate)}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">
                              {row.resolvedItemCount > 0
                                ? `${row.deleted + row.updated}/${row.resolvedItemCount}`
                                : 'No data yet'}
                            </Text>
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              )}
            </Card>
          ))}
        </SimpleGrid>
      </Stack>

      <Text size="xs" c="dimmed">
        Formula: (deleted + updated) / (deleted + updated + verified). Pending items are excluded.
      </Text>
    </Stack>
  );
}
