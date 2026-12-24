package com.qa.banking.security;

/**
 * ParaBank has no account-lockout concept at all (confirmed live: repeated
 * invalid login attempts against the same username always return the same
 * "The username and password could not be verified." error, with no
 * escalating delay, CAPTCHA, or block). This is a self-contained test-side
 * simulation of a lockout gate, layered in front of real ParaBank login
 * attempts so Workflow 6 can demonstrate lockout-after-N-failures test
 * design -- it does not represent, and must never be described as, a real
 * ParaBank security feature. See Phase 1 proposal, section 9, and the
 * analogous SimulatedOtpService from Workflow 2.
 */
public class SimulatedLockoutService {

    private static final int MAX_ATTEMPTS = 3;

    private int failedAttempts = 0;
    private boolean locked = false;

    public void recordFailedAttempt() {
        if (locked) {
            throw new IllegalStateException("Account is already locked");
        }
        failedAttempts++;
        if (failedAttempts >= MAX_ATTEMPTS) {
            locked = true;
        }
    }

    public void recordSuccessfulAttempt() {
        failedAttempts = 0;
    }

    public boolean isLocked() {
        return locked;
    }

    public int failedAttemptCount() {
        return failedAttempts;
    }
}
