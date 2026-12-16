require('dotenv').config();
const { PrismaClient } = require('@prisma/platform-client');
const platformPrisma = new PrismaClient();

async function auditGpha() {
  console.log('=== 1. PLATFORM TENANTS & DEPLOYMENTS ===');
  const tenants = await platformPrisma.tenant.findMany({
    where: { name: { contains: 'GPHA', mode: 'insensitive' } },
    include: {
      deployment: true,
      subscription: { include: { plan: true } },
      auditLogs: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
  console.log(JSON.stringify(tenants, null, 2));

  console.log('\n=== 2. PHYSICAL POSTGRESQL DATABASES ===');
  const dbs = await platformPrisma.$queryRawUnsafe(
    "SELECT datname FROM pg_database WHERE datname LIKE 'zemifix_%'"
  );
  console.log(dbs);

  console.log('\n=== 3. PLATFORM ACTIVATION TOKENS ===');
  const tokens = await platformPrisma.platformAdminActivationToken.findMany({
    orderBy: { createdAt: 'desc' },
  });
  console.log(tokens);

  console.log('\n=== 4. RECENT PROVISIONING AUDIT LOGS ===');
  const logs = await platformPrisma.platformAuditLog.findMany({
    where: {
      action: { in: ['TENANT_PROVISIONING_STARTED', 'TENANT_PROVISIONING_SUCCESS', 'TENANT_PROVISIONING_FAILED', 'PUBLIC_SELF_SERVICE_REGISTRATION_SUBMITTED'] },
    },
    orderBy: { createdAt: 'desc' },
  });
  console.log(logs);

  await platformPrisma.$disconnect();
}

auditGpha().catch((err) => {
  console.error('Audit Error:', err);
  process.exit(1);
});
