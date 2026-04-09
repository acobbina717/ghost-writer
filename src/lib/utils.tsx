import { IconBrandTelegram, IconBrandDiscord, IconBrandInstagram } from '@tabler/icons-react';
import { getSchemaGroupForType } from '../../convex/constants';
import type { HydrationData } from './hydrateTemplate';

/**
 * Get the appropriate social platform icon component.
 * Platforms are fixed per FUNCTIONAL_SPECIFICATION.md §2.1:
 * 'telegram' | 'discord' | 'instagram'
 */
export function getSocialIcon(platform: string, size = 16) {
  switch (platform.toLowerCase()) {
    case 'telegram':
      return <IconBrandTelegram size={size} />;
    case 'discord':
      return <IconBrandDiscord size={size} />;
    case 'instagram':
      return <IconBrandInstagram size={size} />;
    default:
      return null;
  }
}

/**
 * Format a date using Intl.DateTimeFormat with sensible defaults.
 * Uses manual formatting when time is included to avoid hydration mismatches
 * caused by different locale separators on server vs client.
 * 
 * @param date - The date to format
 * @param options - Optional Intl.DateTimeFormatOptions to override defaults
 */
export function formatDate(date: Date, options?: Intl.DateTimeFormatOptions) {
  const d = new Date(date);
  
  // If time options are included, format manually to avoid locale inconsistencies
  if (options?.hour || options?.minute) {
    const dateStr = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(d);
    
    const timeStr = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
    
    return `${dateStr}, ${timeStr}`;
  }
  
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
  }).format(d);
}

/**
 * Build sample hydration data for letter template testing.
 * Generates type-appropriate dispute items based on the schema group.
 */
export function buildSampleData(disputeTypes: string[]): HydrationData {
  const schema = disputeTypes.length > 0 ? getSchemaGroupForType(disputeTypes[0]) : undefined;

  const sampleItems = [];
  if (schema?.group === 'inquiry') {
    sampleItems.push(
      { creditorName: 'Capital One', inquiryDate: '01/15/2025' },
      { creditorName: 'Discover Financial', inquiryDate: '03/22/2025' },
    );
  } else if (schema?.group === 'late_payment') {
    sampleItems.push(
      { creditorName: 'Chase', monthsLate: '60', monthLate: '03/2024' },
      { creditorName: 'Wells Fargo', monthsLate: '30', monthLate: '07/2024' },
    );
  } else {
    sampleItems.push(
      { creditorName: 'Sample Creditor Inc.', accountNumber: 'XXXX-1234', dateOpened: '06/2020', balance: '$4,500' },
      { creditorName: 'Another Company LLC', accountNumber: 'XXXX-5678', dateOpened: '01/2019', balance: '$2,100' },
    );
  }

  return {
    firstName: 'Jane',
    lastName: 'Sample',
    address1: '123 Example St',
    city: 'Anytown',
    state: 'NY',
    zipCode: '10001',
    last4SSN: '1234',
    email: 'jane.sample@example.com',
    phone: '(555) 123-4567',
    dateOfBirth: '01/15/1990',
    disputeType: disputeTypes[0] || 'Collection',
    disputeItems: sampleItems,
  };
}

/**
 * Map a success/removal rate (0-100 | null) to a Mantine color token.
 * Thresholds: ≥70% → green, ≥40% → yellow, <40% → red, null → gray.
 */
export function getSuccessRateColor(rate: number | null): string {
  if (rate === null) return 'gray';
  if (rate >= 70) return 'green';
  if (rate >= 40) return 'yellow';
  return 'red';
}

