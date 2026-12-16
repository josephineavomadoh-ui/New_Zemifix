import { NextRequest, NextResponse } from 'next/server';
import { platformPrisma } from '@/src/lib/platformPrisma';
import {
  verifyPlatformPassword,
  checkPlatformLoginRateLimit,
} from '@/src/lib/platformAuth';
import { validatePlatformCsrf, csrfRejectResponse } from '@/src/lib/platformCsrf';
import {
  signEnrollmentToken,
  createPlatformAdminLoginOtpChallenge,
} from '@/src/lib/platformMfaEnrollment';
import { logPlatformAudit } from '@/src/lib/platformAuditService';

export async function POST(req: NextRequest) {
  if (!(await validatePlatformCsrf(req))) {
    return csrfRejectResponse();
  }

  const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';

  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const rateKey = `${clientIp}-${email.trim().toLowerCase()}`;
    if (!checkPlatformLoginRateLimit(rateKey)) {
      await logPlatformAudit({
        action: 'PLATFORM_LOGIN_RATE_LIMITED',
        targetResource: 'PlatformUser',
        outcome: 'FAILURE',
        clientIp,
        payload: { email },
      });
      return NextResponse.json({ error: 'Too many login attempts. Please try again in 15 minutes.' }, { status: 429 });
    }

    const admin = await platformPrisma.platformUser.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { role: true },
    });

    if (!admin || !admin.isActive) {
      await logPlatformAudit({
        action: 'PLATFORM_LOGIN_FAILED',
        targetResource: 'PlatformUser',
        outcome: 'FAILURE',
        clientIp,
        payload: { email, reason: 'Invalid credentials or inactive account' },
      });
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    const isPasswordValid = await verifyPlatformPassword(password, admin.passwordHash);
    if (!isPasswordValid) {
      await logPlatformAudit({
        platformUserId: admin.id,
        action: 'PLATFORM_LOGIN_FAILED',
        targetResource: 'PlatformUser',
        outcome: 'FAILURE',
        clientIp,
        payload: { email, reason: 'Incorrect password' },
      });
      return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
    }

    // Always generate 6-digit OTP challenge for Platform Admin login verification
    const { plainCode } = createPlatformAdminLoginOtpChallenge(admin.id);
    const enrollmentToken = await signEnrollmentToken(admin.id, admin.email);

    console.log('====================================================');
    console.log(`[PLATFORM ADMIN LOGIN 6-DIGIT OTP]: ${plainCode}`);
    console.log(`Destination: ${admin.email}`);
    console.log('Expires in: 5 minutes');
    console.log('====================================================');

    await logPlatformAudit({
      platformUserId: admin.id,
      action: 'PLATFORM_LOGIN_OTP_DISPATCHED',
      targetResource: 'PlatformUser',
      outcome: 'SUCCESS',
      clientIp,
      payload: { email: admin.email },
    });

    return NextResponse.json({
      status: 'MFA_REQUIRED',
      message: 'A 6-digit verification code has been printed to the server terminal.',
      requiresMfa: true,
      enrollmentToken,
    }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal server error' }, { status: 500 });
  }
}
