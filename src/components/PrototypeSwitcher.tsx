'use client';

/**
 * PROTOTYPE ONLY — floating variant switcher.
 * Lives on a throwaway branch (`prototype/authoring-screen`). Never merge to main.
 * Copied verbatim from `prototype/import-review` (#25).
 */

import { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { ActionIcon, Group, Paper, Text } from '@mantine/core';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';

interface PrototypeSwitcherProps {
  variants: { key: string; name: string }[];
  current: string;
  /** Extra controls rendered to the right of the arrows (e.g. a context toggle). */
  extra?: React.ReactNode;
}

export function PrototypeSwitcher({ variants, current, extra }: PrototypeSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const index = Math.max(0, variants.findIndex((v) => v.key === current));

  const go = (delta: number) => {
    const next = variants[(index + delta + variants.length) % variants.length];
    const params = new URLSearchParams(searchParams.toString());
    params.set('variant', next.key);
    router.replace(`${pathname}?${params.toString()}`);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = document.activeElement;
      const typing =
        el instanceof HTMLElement &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing) return;
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (process.env.NODE_ENV === 'production') return null;

  return (
    <Paper
      shadow="md"
      radius="xl"
      px="md"
      py={6}
      withBorder
      style={{
        position: 'fixed',
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        // Above Mantine's Modal (default zIndex 200) — Variant B is a fullScreen
        // Modal, and at Z.MOBILE_NAV + 10 the switcher renders underneath it,
        // stranding you on B with no visible way back.
        zIndex: 500,
        backgroundColor: 'var(--mantine-color-dark-8, #111)',
        color: '#fff',
      }}
    >
      <Group gap="sm" wrap="nowrap">
        <ActionIcon variant="subtle" color="gray" onClick={() => go(-1)} aria-label="Previous variant">
          <IconChevronLeft size={16} color="#fff" />
        </ActionIcon>
        <Text size="sm" fw={600} c="#fff" style={{ whiteSpace: 'nowrap' }}>
          {variants[index]?.key} — {variants[index]?.name}
        </Text>
        <ActionIcon variant="subtle" color="gray" onClick={() => go(1)} aria-label="Next variant">
          <IconChevronRight size={16} color="#fff" />
        </ActionIcon>
        {extra}
      </Group>
    </Paper>
  );
}
