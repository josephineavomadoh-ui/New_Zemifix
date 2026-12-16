import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { generateUuidV7 } from '@/src/lib/uuid';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (_req, { tx }) => {
    const customers = await tx.customer.findMany({
      where: { deletedAt: null },
      include: {
        sites: true,
        contacts: true,
        contracts: true,
      },
      orderBy: { customerNumber: 'asc' },
    });

    return NextResponse.json({ customers, count: customers.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'invoice', action: 'read', requiredMode: 'contractor' },
  async (req, { tx }) => {
    const body = await req.json();
    const ts = Date.now();
    const customerNumber = body.customerNumber ?? `CUST-${new Date().getFullYear()}-${ts.toString().slice(-6)}`;

    const customer = await tx.customer.create({
      data: {
        id: generateUuidV7(),
        customerNumber,
        name: body.name,
        taxId: body.taxId ?? null,
        billingAddress: body.billingAddress,
        primaryPhone: body.primaryPhone,
        primaryEmail: body.primaryEmail,
        paymentTermsDays: body.paymentTermsDays ? parseInt(body.paymentTermsDays) : 30,
        creditLimit: body.creditLimit ? parseFloat(body.creditLimit) : 0,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, customer }, { status: 201 });
  }
);
