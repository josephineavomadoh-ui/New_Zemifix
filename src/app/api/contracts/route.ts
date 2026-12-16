import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { createCustomerContract, getContracts } from '@/src/lib/services/contractService';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (_req) => {
    const contracts = await getContracts();
    return NextResponse.json({ contracts, count: contracts.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (req, { user }) => {
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });

    const body = await req.json();
    const contract = await createCustomerContract(user, {
      customerId: body.customerId,
      title: body.title,
      description: body.description,
      startDate: new Date(body.startDate),
      endDate: new Date(body.endDate),
      slaPolicyId: body.slaPolicyId,
      billingFrequency: body.billingFrequency,
      contractValue: body.contractValue ? parseFloat(body.contractValue) : 0,
      siteIds: body.siteIds ?? [],
    });

    return NextResponse.json({ success: true, contract }, { status: 201 });
  }
);
