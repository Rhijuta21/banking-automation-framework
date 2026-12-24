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
export class SimulatedOtpService {
  private static readonly MAX_ATTEMPTS = 3;

  private readonly code: string;
  private attemptCount = 0;
  private locked = false;

  constructor() {
    this.code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
  }

  issuedCode(): string {
    return this.code;
  }

  verify(enteredCode: string): boolean {
    if (this.locked) {
      throw new Error(`OTP gate is locked after ${SimulatedOtpService.MAX_ATTEMPTS} failed attempts`);
    }

    this.attemptCount++;
    const correct = this.code === enteredCode;

    if (!correct && this.attemptCount >= SimulatedOtpService.MAX_ATTEMPTS) {
      this.locked = true;
    }

    return correct;
  }

  isLocked(): boolean {
    return this.locked;
  }

  attempts(): number {
    return this.attemptCount;
  }
}
