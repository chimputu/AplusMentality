import { describe, expect, it } from 'vitest';
import {
  GROUP_PRICE_LABEL,
  GROUP_TUTORING_FROM_ZMW,
  INDIVIDUAL_WORKLOAD_PRICES,
  MATERIALS_PRICE_ZMW,
  UNSET_INDIVIDUAL_PRICE_LABEL,
  calculateTutoringQuote,
  formatWorkloadLabel,
  isValidWorkloadLevel,
} from '@/lib/tutoring-pricing';

describe('tutoring-pricing', () => {
  it('defines exact approved Kwacha prices', () => {
    expect(MATERIALS_PRICE_ZMW).toBe(0);
    expect(GROUP_TUTORING_FROM_ZMW).toBe(100);
    expect(INDIVIDUAL_WORKLOAD_PRICES).toEqual({
      STANDARD: 150,
      HEAVY: 200,
      VERY_HEAVY: 250,
    });
  });

  it.each([
    ['STANDARD', 150, 'K150 per course'],
    ['HEAVY', 200, 'K200 per course'],
    ['VERY_HEAVY', 250, 'K250 per course'],
  ] as const)('calculates %s individual price identically across Online, Physical, and Hybrid', (level, expectedAmount, expectedLabel) => {
    for (const deliveryMode of ['ONLINE', 'PHYSICAL', 'HYBRID'] as const) {
      const quote = calculateTutoringQuote({
        sessionType: 'PERSONAL',
        deliveryMode,
        workloadLevel: level,
      });
      expect(quote.amount).toBe(expectedAmount);
      expect(quote.currency).toBe('ZMW');
      expect(quote.priceConfirmed).toBe(true);
      expect(quote.workloadLevel).toBe(level);
      expect(quote.displayLabel).toBe(expectedLabel);
      expect(quote.deliveryMode).toBe(deliveryMode);
    }
  });

  it('shows confirmation range when individual course has no workload level', () => {
    const quote = calculateTutoringQuote({
      sessionType: 'PERSONAL',
      deliveryMode: 'ONLINE',
      workloadLevel: null,
    });
    expect(quote.amount).toBeNull();
    expect(quote.priceConfirmed).toBe(false);
    expect(quote.workloadLevel).toBeNull();
    expect(quote.displayLabel).toBe(UNSET_INDIVIDUAL_PRICE_LABEL);
  });

  it('calculates group tutoring from K100 per student per course across all modes', () => {
    for (const deliveryMode of ['ONLINE', 'PHYSICAL', 'HYBRID'] as const) {
      const quote = calculateTutoringQuote({
        sessionType: 'GROUP',
        deliveryMode,
        workloadLevel: 'VERY_HEAVY',
      });
      expect(quote.amount).toBe(100);
      expect(quote.currency).toBe('ZMW');
      expect(quote.priceConfirmed).toBe(true);
      expect(quote.displayLabel).toBe(GROUP_PRICE_LABEL);
    }
  });

  it('validates and formats workload levels', () => {
    expect(isValidWorkloadLevel('STANDARD')).toBe(true);
    expect(isValidWorkloadLevel('HEAVY')).toBe(true);
    expect(isValidWorkloadLevel('VERY_HEAVY')).toBe(true);
    expect(isValidWorkloadLevel('CUSTOM')).toBe(false);
    expect(formatWorkloadLabel('STANDARD')).toBe('Standard');
    expect(formatWorkloadLabel('HEAVY')).toBe('Heavy');
    expect(formatWorkloadLabel('VERY_HEAVY')).toBe('Very heavy');
    expect(formatWorkloadLabel(null)).toBe('Not set');
  });
});
