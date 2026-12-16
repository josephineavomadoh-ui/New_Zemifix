import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { createContractRateCard } from '@/src/lib/services/contractService';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (_req, { tx, params }) => {
    const { id } = params ?? {};
    if (!id) return NextResponse.json({ error: 'Contract ID required' }, { status: 400 });

    const contract = await tx.customerContract.findUnique({
      where: { id },
      include: {
        customer: true,
        slaPolicy: { include: { rules: true, calendar: true } },
        contractSites: { include: { site: true } },
        rateCards: true,
      },
    });

    if (!contract) {
      return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
    }

    return NextResponse.json({ contract });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (req, { user, params }) => {
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });
    const { id } = params ?? {};
    if (!id) return NextResponse.json({ error: 'Contract ID required' }, { status: 400 });

    const body = await req.json();
    const rateCard = await createContractRateCard(user, {
      contractId: id,
      category: body.category,
      hourlyRate: parseFloat(body.hourlyRate),
    });

    return NextResponse.json({ success: true, rateCard }, { status: 201 });
  }
);
