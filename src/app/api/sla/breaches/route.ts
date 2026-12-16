import { NextResponse } from 'next/server';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { evaluateAllActiveSlaBreaches, getSlaBreachLogs } from '@/src/lib/services/slaService';

export const GET = withApiSecurity(
  { realm: 'STAFF', resource: 'work_order', action: 'read', requiredMode: 'contractor' },
  async () => {
    const breachLogs = await getSlaBreachLogs();
    return NextResponse.json({ breachLogs, count: breachLogs.length });
  }
);

export const POST = withApiSecurity(
  { realm: 'STAFF', resource: 'work_order', action: 'read', requiredMode: 'contractor' },
  async () => {
    const result = await evaluateAllActiveSlaBreaches();
    return NextResponse.json({ success: true, ...result });
  }
);
