require('dotenv').config();
const { PrismaClient: PlatformPrismaClient } = require('@prisma/platform-client');
const platformPrisma = new PlatformPrismaClient();

async function testResolveTenant() {
  const tenantId = '80f3fa63-71bb-4658-a9a2-f24096f5e939'; // Zempiski Hotel

  console.log('=== Testing platformPrisma lookup for Zempiski Hotel tenantId ===');
  const tenant = await platformPrisma.tenant.findUnique({
    where: { id: tenantId },
    include: { deployment: true },
  });

  console.log('Tenant Record:', {
    id: tenant?.id,
    slug: tenant?.slug,
    name: tenant?.name,
    status: tenant?.status,
    deploymentStatus: tenant?.deployment?.status,
    dbName: tenant?.deployment?.dbName,
  });

  await platformPrisma.$disconnect();
  process.exit(0);
}

testResolveTenant().catch((err) => {
  console.error('Error:', err);
  process.exit(1);
});
