import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { createQuote } from '@/src/lib/services/quoteService';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (_req, { tx }) => {
    const quotes = await tx.quote.findMany({
      where: { deletedAt: null },
      include: {
        customer: { select: { name: true, customerNumber: true } },
        site: { select: { name: true, siteCode: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ quotes, count: quotes.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (req, { user }) => {
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });

    const body = await req.json();
    const quote = await createQuote(user, body);

    return NextResponse.json({ success: true, quote }, { status: 201 });
  }
);
