import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { generateUuidV7 } from '@/src/lib/uuid';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (_req, { tx, params }) => {
    const { id } = params ?? {};
    if (!id) return NextResponse.json({ error: 'Customer ID required' }, { status: 400 });

    const sites = await tx.customerSite.findMany({
      where: { customerId: id, deletedAt: null },
      orderBy: { siteCode: 'asc' },
    });

    return NextResponse.json({ sites, count: sites.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (req, { tx, params }) => {
    const { id } = params ?? {};
    if (!id) return NextResponse.json({ error: 'Customer ID required' }, { status: 400 });

    const body = await req.json();
    const site = await tx.customerSite.create({
      data: {
        id: generateUuidV7(),
        customerId: id,
        siteCode: body.siteCode,
        name: body.name,
        address: body.address,
        primaryContactName: body.primaryContactName ?? null,
        primaryContactPhone: body.primaryContactPhone ?? null,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, site }, { status: 201 });
  }
);
