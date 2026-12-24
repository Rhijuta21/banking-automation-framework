import { test, expect } from '@playwright/test';
import { calculateEmi, generateAmortizationSchedule } from '../finance/loanCalculator';

/**
 * Pure unit tests for this project's own EMI/amortization module -- no
 * ParaBank interaction, no browser needed (these tests never request the
 * `page` fixture, so Playwright never launches one).
 */
test.describe('Loan calculator (project-owned EMI module)', () => {
  test('matches a known reference EMI value', () => {
    // P=100000, 10% annual, 12 months -> a widely-published reference EMI of ~8791.59.
    expect(calculateEmi(100_000, 10, 12)).toBeCloseTo(8791.59, 1);
  });

  test('zero-interest loan splits the principal evenly', () => {
    expect(calculateEmi(1200, 0, 12)).toBe(100);
  });

  test('rejects a non-positive principal or tenure', () => {
    expect(() => calculateEmi(0, 10, 12)).toThrow();
    expect(() => calculateEmi(1000, 10, 0)).toThrow();
  });

  test('amortization schedule fully repays the principal with zero residual balance', () => {
    const schedule = generateAmortizationSchedule(100_000, 10, 12);

    expect(schedule).toHaveLength(12);
    expect(schedule[11].remainingBalance).toBe(0);

    const totalPrincipalPaid = schedule.reduce((sum, row) => sum + row.principalComponent, 0);
    expect(totalPrincipalPaid).toBeCloseTo(100_000, 1);
  });

  test('each row\'s balance decreases monotonically', () => {
    const schedule = generateAmortizationSchedule(50_000, 8, 24);

    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].remainingBalance).toBeLessThanOrEqual(schedule[i - 1].remainingBalance);
    }
  });

  test('zero-interest amortization has no interest component in any row', () => {
    const schedule = generateAmortizationSchedule(6000, 0, 6);
    for (const row of schedule) {
      expect(row.interestComponent).toBe(0);
    }
  });
});
