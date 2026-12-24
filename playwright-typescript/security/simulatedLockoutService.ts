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
export class SimulatedLockoutService {
  private static readonly MAX_ATTEMPTS = 3;

  private failedAttempts = 0;
  private locked = false;

  /** Call after each real ParaBank login attempt that comes back invalid. */
  recordFailedAttempt(): void {
    if (this.locked) {
      throw new Error('Account is already locked');
    }
    this.failedAttempts++;
    if (this.failedAttempts >= SimulatedLockoutService.MAX_ATTEMPTS) {
      this.locked = true;
    }
  }

  recordSuccessfulAttempt(): void {
    this.failedAttempts = 0;
  }

  isLocked(): boolean {
    return this.locked;
  }

  failedAttemptCount(): number {
    return this.failedAttempts;
  }
}
