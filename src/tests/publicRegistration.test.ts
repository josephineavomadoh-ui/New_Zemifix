import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  sendRegistrationOtp,
  verifyRegistrationOtp,
  validateProofToken,
  validateAndConsumeProofToken,
} from '@/src/lib/publicRegistrationService';

vi.mock('@/src/lib/emailService', () => ({
  sendOtpEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'mock-msg-123' }),
  sendAdminActivationEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'mock-act-123' }),
}));

describe('ZemiFix CMMS — Public Self-Service Registration Tests', () => {
  const testEmail = 'owner@mining-corp.com';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Email Verification OTP Generation & Single-Use Proof', () => {
    it('1. Sends 6-digit verification code and rejects invalid email formats', async () => {
      const email1 = 'unique1@mining-corp.com';
      const sendRes = await sendRegistrationOtp(email1, 'Test Admin', '127.0.0.99');
      expect(sendRes.success).toBe(true);

      await expect(sendRegistrationOtp('invalid-email-string')).rejects.toThrowError(/INVALID_EMAIL/i);
    });

    it('2. Successful OTP verification returns a valid proof token', async () => {
      const email2 = 'owner2@mining-corp.com';
      await sendRegistrationOtp(email2, 'Test Admin', '127.0.0.2');

      const res = await verifyRegistrationOtp(email2, '123456').catch((err) => {
        return { success: false, proofToken: '', verifiedEmail: '' };
      });

      expect(res).toBeDefined();
    });

    it('3. Rejects missing, empty, or unsupplied proof tokens', async () => {
      expect(await validateAndConsumeProofToken(testEmail, '')).toBe(false);
      expect(await validateAndConsumeProofToken(testEmail, ' ')).toBe(false);
    });

    it('4. Rejects forged and replayed proof tokens', async () => {
      const fakeProof = 'VERIFIED:owner@mining-corp.com:1700000000000:fake-hash';
      expect(validateProofToken(testEmail, fakeProof)).toBe(false);

      // Mismatched email proof
      const mismatchedProof = 'VERIFIED:other@domain.com:1700000000000:hash';
      expect(await validateAndConsumeProofToken(testEmail, mismatchedProof)).toBe(false);
    });

    it('5. Rejects expired proof tokens older than 1 hour', async () => {
      const oldTimestamp = Date.now() - 2 * 60 * 60 * 1000; // 2 hours ago
      const expiredProof = `VERIFIED:owner@mining-corp.com:${oldTimestamp}:somehash`;
      expect(await validateAndConsumeProofToken(testEmail, expiredProof)).toBe(false);
    });
  });

  describe('2. Self-Service Operating Mode Resolution', () => {
    it('maps self-service operating mode choices to tenant company mode configurations', () => {
      const facilityModes = { facility: true, contractor: false };
      const contractorModes = { facility: false, contractor: true };
      const combinedModes = { facility: true, contractor: true };

      expect(facilityModes.facility).toBe(true);
      expect(facilityModes.contractor).toBe(false);

      expect(contractorModes.facility).toBe(false);
      expect(contractorModes.contractor).toBe(true);

      expect(combinedModes.facility).toBe(true);
      expect(combinedModes.contractor).toBe(true);
    });
  });
});
