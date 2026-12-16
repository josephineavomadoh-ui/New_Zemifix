import { NextRequest, NextResponse } from 'next/server';
import { sendRegistrationOtp } from '@/src/lib/publicRegistrationService';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email, name } = body;
    const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';

    if (!email) {
      return NextResponse.json({ error: 'Work email address is required' }, { status: 400 });
    }

    const result = await sendRegistrationOtp(email, name, clientIp);
    return NextResponse.json(result);
  } catch (err: any) {
    const status = err.message?.startsWith('RATE_LIMIT_EXCEEDED') ? 429 : 400;
    return NextResponse.json({ error: err.message ?? 'Failed to send verification code' }, { status });
  }
}
