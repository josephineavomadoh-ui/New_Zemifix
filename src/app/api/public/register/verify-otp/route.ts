import { NextRequest, NextResponse } from 'next/server';
import { verifyRegistrationOtp } from '@/src/lib/publicRegistrationService';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email, otpCode } = body;

    if (!email || !otpCode) {
      return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 });
    }

    const result = await verifyRegistrationOtp(email, otpCode);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Verification failed' }, { status: 400 });
  }
}
