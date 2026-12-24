package com.qa.banking.finance;

import java.util.ArrayList;
import java.util.List;

/**
 * EMI / amortization-schedule calculator. ParaBank's real "Request Loan"
 * feature has no interest-rate or repayment-schedule concept at all --
 * confirmed live, its AJAX response only ever carries
 * {loanProviderName, approved, accountId, message}. This class is this
 * project's own addition, built to exercise the master prompt's EMI/
 * amortization testing requirement; it is tested as a standalone financial
 * calculation, never presented as something ParaBank computes. See Phase 1
 * proposal, section 9.
 */
public final class LoanCalculator {

    private LoanCalculator() {}

    public record AmortizationRow(
            int month,
            double emi,
            double principalComponent,
            double interestComponent,
            double remainingBalance
    ) {}

    /** Standard reducing-balance EMI formula: P * r * (1+r)^n / ((1+r)^n - 1). */
    public static double calculateEmi(double principal, double annualInterestRatePercent, int tenureMonths) {
        if (principal <= 0 || tenureMonths <= 0) {
            throw new IllegalArgumentException("principal and tenureMonths must be positive");
        }
        if (annualInterestRatePercent == 0) {
            return round2(principal / tenureMonths);
        }

        double monthlyRate = annualInterestRatePercent / 12 / 100;
        double factor = Math.pow(1 + monthlyRate, tenureMonths);
        double emi = (principal * monthlyRate * factor) / (factor - 1);
        return round2(emi);
    }

    public static List<AmortizationRow> generateAmortizationSchedule(
            double principal, double annualInterestRatePercent, int tenureMonths) {
        double emi = calculateEmi(principal, annualInterestRatePercent, tenureMonths);
        double monthlyRate = annualInterestRatePercent / 12 / 100;

        List<AmortizationRow> schedule = new ArrayList<>();
        double balance = principal;

        for (int month = 1; month <= tenureMonths; month++) {
            double interestComponent = round2(balance * monthlyRate);
            boolean isLastMonth = month == tenureMonths;
            double principalComponent = isLastMonth ? round2(balance) : round2(emi - interestComponent);
            balance = round2(balance - principalComponent);

            schedule.add(new AmortizationRow(
                    month,
                    isLastMonth ? round2(principalComponent + interestComponent) : emi,
                    principalComponent,
                    interestComponent,
                    Math.max(0, balance)));
        }

        return schedule;
    }

    private static double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
