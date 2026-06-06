'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ActionIcon,
  Badge,
  Card,
  Center,
  Group,
  Loader,
  RingProgress,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconChartBar, IconEdit, IconFileText, IconPlus } from '@tabler/icons-react';
import { useQuery } from 'convex/react';
import { api } from '../../../../convex/_generated/api';
import { EmptyState } from '@/components/EmptyState';
import { LinkButton } from '@/components/LinkButton';
import { getSuccessRateColor } from '@/lib/utils';
import { FW } from '@/theme/ghost-theme';

function formatRate(rate: number | null) {
  return rate === null ? 'No data yet' : `${rate}%`;
}

export default function AdminPage() {
  const router = useRouter();
  const letters = useQuery(api.letters.getAdminLetterStatCards);

  if (letters === undefined) {
    return <Center h="50vh"><Loader size="lg" /></Center>;
  }

  return (
    <Stack gap="xl">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={1} mb="xs">Letter Performance</Title>
          <Text c="dimmed">Track template outcomes and manage published versions.</Text>
        </div>
        <LinkButton href="/admin/letters/new" leftSection={<IconPlus size={16} />}>
          Create Letter
        </LinkButton>
      </Group>

      {letters.length === 0 ? (
        <EmptyState
          icon={<IconFileText size={48} />}
          title="No Letters Yet"
          description="Create a letter template to start tracking version performance."
          action={{
            label: 'Create Letter',
            href: '/admin/letters/new',
            icon: <IconPlus size={16} />,
          }}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {letters.map((letter) => {
            const color = getSuccessRateColor(letter.successRate);
            const ringValue = letter.successRate ?? 0;
            return (
              <Card
                key={letter.id}
                withBorder
                padding="md"
                className="card-interactive"
                role="button"
                tabIndex={0}
                onClick={() => router.push(`/admin/letters/${letter.id}/analytics`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    router.push(`/admin/letters/${letter.id}/analytics`);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <Stack gap={4} style={{ minWidth: 0 }}>
                    <Text fw={FW.HEADING} truncate>{letter.title}</Text>
                    <Group gap="xs">
                      <Badge variant="light" color="gray" size="sm">
                        {letter.versionCount} version{letter.versionCount === 1 ? '' : 's'}
                      </Badge>
                      <Badge variant="light" color={color} size="sm">
                        {formatRate(letter.successRate)}
                      </Badge>
                    </Group>
                    <Text size="xs" c="dimmed">
                      {letter.resolvedItemCount > 0
                        ? `${letter.resolvedItemCount} resolved item${letter.resolvedItemCount === 1 ? '' : 's'}`
                        : 'No completed rounds'}
                    </Text>
                  </Stack>
                  <RingProgress
                    size={76}
                    thickness={7}
                    roundCaps
                    sections={[{ value: ringValue, color }]}
                    label={
                      <Text size="xs" fw={FW.HEADING} ta="center">
                        {letter.successRate === null ? '—' : `${letter.successRate}%`}
                      </Text>
                    }
                  />
                </Group>

                <Group justify="flex-end" mt="md" gap="xs">
                  <Tooltip label="Analytics">
                    <ActionIcon
                      component={Link}
                      href={`/admin/letters/${letter.id}/analytics`}
                      variant="light"
                      aria-label={`View analytics for ${letter.title}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <IconChartBar size={16} />
                    </ActionIcon>
                  </Tooltip>
                  <Tooltip label="Edit versions">
                    <ActionIcon
                      component={Link}
                      href={`/admin/letters/${letter.id}`}
                      variant="light"
                      aria-label={`Edit ${letter.title}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      <IconEdit size={16} />
                    </ActionIcon>
                  </Tooltip>
                </Group>
              </Card>
            );
          })}
        </SimpleGrid>
      )}
    </Stack>
  );
}
