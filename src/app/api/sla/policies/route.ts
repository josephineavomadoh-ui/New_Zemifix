import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { createSlaPolicy, getSlaPolicies } from '@/src/lib/services/slaService';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'settings', action: 'manage', requiredMode: 'contractor' },
  async () => {
    const policies = await getSlaPolicies();
    return NextResponse.json({ policies, count: policies.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'settings', action: 'manage', requiredMode: 'contractor' },
  async (req, { user }) => {
    if (!user) return NextResponse.json({ error: 'UNAUTHORIZED: Active staff session required' }, { status: 401 });

    const body = await req.json();
    const policy = await createSlaPolicy(user, body);

    return NextResponse.json({ success: true, policy }, { status: 201 });
  }
);
