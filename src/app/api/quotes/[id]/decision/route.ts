import { NextRequest, NextResponse } from 'next/server';
import { getCurrentPortalContact } from '@/src/lib/portalAuth';
import { acceptCustomerQuote } from '@/src/lib/services/quoteService';
import { verifyOperatingMode } from '@/src/lib/authWrapper';
import { prisma } from '@/src/lib/prisma';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await verifyOperatingMode(prisma as any, 'contractor');
    const contact = await getCurrentPortalContact(req);
    if (!contact) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    if (body.decision !== 'ACCEPTED' && body.decision !== 'DECLINED') {
      return NextResponse.json({ error: 'Decision must be ACCEPTED or DECLINED.' }, { status: 400 });
    }
    const { id } = await params;
    const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const result = await acceptCustomerQuote(
      contact,
      id,
      clientIp,
      typeof body.decisionNotes === 'string' ? body.decisionNotes : undefined,
      body.decision
    );
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    const status = err.message?.startsWith('FORBIDDEN:') ? 403 : 400;
    return NextResponse.json({ error: err.message ?? 'Failed quote decision' }, { status });
  }
}
