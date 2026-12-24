package com.qa.banking.security;

import java.security.SecureRandom;

/**
 * ParaBank has no OTP/2FA concept anywhere in the application (confirmed
 * during Phase 1 research against the live services.htm/sitemap.htm and the
 * transfer.htm AJAX flow itself, which posts straight to
 * services_proxy/bank/transfer with no second factor). This class is a
 * self-contained test-side simulation of an OTP gate, layered in front of a
 * real ParaBank transfer so Workflow 2 can demonstrate OTP-success,
 * OTP-failure, and OTP-retry test design -- it does not represent, and must
 * never be described as, a real ParaBank security feature. See the Banking
 * Automation Framework Phase 1 proposal, section 9, for the scope rationale.
 */
public class SimulatedOtpService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_ATTEMPTS = 3;

    private final String issuedCode;
    private int attempts = 0;
    private boolean locked = false;

    public SimulatedOtpService() {
        this.issuedCode = String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    public String issuedCode() {
        return issuedCode;
    }

    public boolean verify(String enteredCode) {
        if (locked) {
            throw new IllegalStateException("OTP gate is locked after " + MAX_ATTEMPTS + " failed attempts");
        }

        attempts++;
        boolean correct = issuedCode.equals(enteredCode);

        if (!correct && attempts >= MAX_ATTEMPTS) {
            locked = true;
        }

        return correct;
    }

    public boolean isLocked() {
        return locked;
    }

    public int attempts() {
        return attempts;
    }
}
