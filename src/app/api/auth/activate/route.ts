import { NextRequest, NextResponse } from 'next/server';
import { activateCompanyAdminAccount } from '@/src/lib/adminActivationService';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token, password } = body;

    if (!token || !password) {
      return NextResponse.json({ error: 'Activation token and password are required' }, { status: 400 });
    }

    const result = await activateCompanyAdminAccount({
      rawToken: token,
      newPassword: password,
    });

    return NextResponse.json({ success: true, message: 'Account successfully activated. Please sign in.', email: result.userEmail });
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Account activation failed' }, { status: 400 });
  }
}
