// lib/tutoring-pricing.ts
// Single source of truth for A+ Mentality tutoring prices (in ZMW / Kwacha).
// Always compute tutoring prices on the server — never trust a client-supplied rate.

export type TutoringWorkloadLevel = 'STANDARD' | 'HEAVY' | 'VERY_HEAVY';
export type TutoringSessionType = 'PERSONAL' | 'GROUP';
export type TutoringDeliveryMode = 'ONLINE' | 'PHYSICAL' | 'HYBRID';

export const CURRENCY_CODE = 'ZMW' as const;
export const MATERIALS_PRICE_ZMW = 0;
export const GROUP_TUTORING_FROM_ZMW = 100;

export const INDIVIDUAL_WORKLOAD_PRICES: Record<TutoringWorkloadLevel, number> = {
  STANDARD: 150,
  HEAVY: 200,
  VERY_HEAVY: 250,
};

export const WORKLOAD_LEVEL_OPTIONS: ReadonlyArray<{
  value: TutoringWorkloadLevel;
  label: string;
  price: number;
  summary: string;
}> = [
  {
    value: 'STANDARD',
    label: 'Standard',
    price: 150,
    summary: 'K150 per course',
  },
  {
    value: 'HEAVY',
    label: 'Heavy',
    price: 200,
    summary: 'K200 per course',
  },
  {
    value: 'VERY_HEAVY',
    label: 'Very heavy',
    price: 250,
    summary: 'K250 per course',
  },
];

export const DELIVERY_MODE_OPTIONS: ReadonlyArray<{
  value: TutoringDeliveryMode;
  label: string;
}> = [
  { value: 'ONLINE', label: 'Online' },
  { value: 'PHYSICAL', label: 'Physical' },
  { value: 'HYBRID', label: 'Hybrid' },
];

export const UNSET_INDIVIDUAL_PRICE_LABEL =
  'K150 to K250, confirmed before you book';
export const GROUP_PRICE_LABEL = 'From K100 per student per course';
export const MAX_SESSION_DURATION_LABEL = 'Each tutoring session lasts up to 2 hours.';
export const MOBILE_MONEY_COMING_SOON_NOTE =
  'Mobile money coming soon: Airtel, MTN and Zamtel.';

export function isValidWorkloadLevel(
  value: unknown,
): value is TutoringWorkloadLevel {
  return value === 'STANDARD' || value === 'HEAVY' || value === 'VERY_HEAVY';
}

export function formatWorkloadLabel(
  level: TutoringWorkloadLevel | null | undefined,
): string {
  switch (level) {
    case 'STANDARD':
      return 'Standard';
    case 'HEAVY':
      return 'Heavy';
    case 'VERY_HEAVY':
      return 'Very heavy';
    default:
      return 'Not set';
  }
}

export interface TutoringQuote {
  sessionType: TutoringSessionType;
  deliveryMode: TutoringDeliveryMode;
  workloadLevel: TutoringWorkloadLevel | null;
  amount: number | null;
  currency: typeof CURRENCY_CODE;
  priceConfirmed: boolean;
  displayLabel: string;
}

/**
 * Calculates the authoritative server-side price quote for a tutoring request.
 * Online, Physical, and Hybrid all carry the exact same price.
 */
export function calculateTutoringQuote(input: {
  sessionType: TutoringSessionType;
  deliveryMode?: TutoringDeliveryMode;
  workloadLevel?: TutoringWorkloadLevel | null;
}): TutoringQuote {
  const deliveryMode: TutoringDeliveryMode = input.deliveryMode ?? 'ONLINE';
  const workloadLevel = input.workloadLevel ?? null;

  if (input.sessionType === 'GROUP') {
    return {
      sessionType: 'GROUP',
      deliveryMode,
      workloadLevel,
      amount: GROUP_TUTORING_FROM_ZMW,
      currency: CURRENCY_CODE,
      priceConfirmed: true,
      displayLabel: GROUP_PRICE_LABEL,
    };
  }

  if (workloadLevel && isValidWorkloadLevel(workloadLevel)) {
    const amount = INDIVIDUAL_WORKLOAD_PRICES[workloadLevel];
    return {
      sessionType: 'PERSONAL',
      deliveryMode,
      workloadLevel,
      amount,
      currency: CURRENCY_CODE,
      priceConfirmed: true,
      displayLabel: `K${amount} per course`,
    };
  }

  return {
    sessionType: 'PERSONAL',
    deliveryMode,
    workloadLevel: null,
    amount: null,
    currency: CURRENCY_CODE,
    priceConfirmed: false,
    displayLabel: UNSET_INDIVIDUAL_PRICE_LABEL,
  };
}
