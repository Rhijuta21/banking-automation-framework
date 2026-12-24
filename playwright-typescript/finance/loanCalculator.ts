/**
 * EMI / amortization-schedule calculator. ParaBank's real "Request Loan"
 * feature has no interest-rate or repayment-schedule concept at all --
 * confirmed live, its AJAX response only ever carries
 * {loanProviderName, approved, accountId, message}. This module is this
 * project's own addition, built to exercise the master prompt's EMI/
 * amortization testing requirement; it is tested as a standalone financial
 * calculation, never presented as something ParaBank computes. See Phase 1
 * proposal, section 9.
 */

export interface AmortizationRow {
  month: number;
  emi: number;
  principalComponent: number;
  interestComponent: number;
  remainingBalance: number;
}

/** Standard reducing-balance EMI formula: P * r * (1+r)^n / ((1+r)^n - 1). */
export function calculateEmi(principal: number, annualInterestRatePercent: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) {
    throw new Error('principal and tenureMonths must be positive');
  }
  if (annualInterestRatePercent === 0) {
    return round2(principal / tenureMonths);
  }

  const monthlyRate = annualInterestRatePercent / 12 / 100;
  const factor = Math.pow(1 + monthlyRate, tenureMonths);
  const emi = (principal * monthlyRate * factor) / (factor - 1);
  return round2(emi);
}

export function generateAmortizationSchedule(
  principal: number,
  annualInterestRatePercent: number,
  tenureMonths: number,
): AmortizationRow[] {
  const emi = calculateEmi(principal, annualInterestRatePercent, tenureMonths);
  const monthlyRate = annualInterestRatePercent / 12 / 100;

  const schedule: AmortizationRow[] = [];
  let balance = principal;

  for (let month = 1; month <= tenureMonths; month++) {
    const interestComponent = round2(balance * monthlyRate);
    // Last installment absorbs any rounding drift so the schedule lands
    // exactly on zero instead of a stray cent of residual balance.
    const isLastMonth = month === tenureMonths;
    const principalComponent = isLastMonth ? round2(balance) : round2(emi - interestComponent);
    balance = round2(balance - principalComponent);

    schedule.push({
      month,
      emi: isLastMonth ? round2(principalComponent + interestComponent) : emi,
      principalComponent,
      interestComponent,
      remainingBalance: Math.max(0, balance),
    });
  }

  return schedule;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
