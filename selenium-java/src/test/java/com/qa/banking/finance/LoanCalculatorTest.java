package com.qa.banking.finance;

import org.testng.annotations.Test;

import java.util.List;

import static org.testng.Assert.*;

/**
 * Pure unit tests for this project's own EMI/amortization module -- no
 * ParaBank interaction, no WebDriver needed.
 */
public class LoanCalculatorTest {

    @Test(description = "Matches a known reference EMI value")
    public void matchesKnownReferenceEmi() {
        // P=100000, 10% annual, 12 months -> a widely-published reference EMI of ~8791.59.
        assertEquals(LoanCalculator.calculateEmi(100_000, 10, 12), 8791.59, 1.0);
    }

    @Test(description = "Zero-interest loan splits the principal evenly")
    public void zeroInterestSplitsPrincipalEvenly() {
        assertEquals(LoanCalculator.calculateEmi(1200, 0, 12), 100.0);
    }

    @Test(description = "Rejects a non-positive principal or tenure")
    public void rejectsInvalidInputs() {
        assertThrows(IllegalArgumentException.class, () -> LoanCalculator.calculateEmi(0, 10, 12));
        assertThrows(IllegalArgumentException.class, () -> LoanCalculator.calculateEmi(1000, 10, 0));
    }

    @Test(description = "Amortization schedule fully repays the principal with zero residual balance")
    public void scheduleFullyRepaysThePrincipal() {
        List<LoanCalculator.AmortizationRow> schedule = LoanCalculator.generateAmortizationSchedule(100_000, 10, 12);

        assertEquals(schedule.size(), 12);
        assertEquals(schedule.get(11).remainingBalance(), 0.0);

        double totalPrincipalPaid = schedule.stream().mapToDouble(LoanCalculator.AmortizationRow::principalComponent).sum();
        assertEquals(totalPrincipalPaid, 100_000.0, 1.0);
    }

    @Test(description = "Each row's balance decreases monotonically")
    public void balanceDecreasesMonotonically() {
        List<LoanCalculator.AmortizationRow> schedule = LoanCalculator.generateAmortizationSchedule(50_000, 8, 24);

        for (int i = 1; i < schedule.size(); i++) {
            assertTrue(schedule.get(i).remainingBalance() <= schedule.get(i - 1).remainingBalance());
        }
    }

    @Test(description = "Zero-interest amortization has no interest component in any row")
    public void zeroInterestHasNoInterestComponent() {
        List<LoanCalculator.AmortizationRow> schedule = LoanCalculator.generateAmortizationSchedule(6000, 0, 6);

        for (LoanCalculator.AmortizationRow row : schedule) {
            assertEquals(row.interestComponent(), 0.0);
        }
    }
}
