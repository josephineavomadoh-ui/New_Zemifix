import 'dotenv/config';
import { PrismaClient as DevPrismaClient } from '@prisma/client';

async function auditDashboardDataSources() {
  console.log('=== ZemiFix CMMS — Dashboard Data Sources Audit ===\n');

  const devPrisma = new DevPrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
  });

  const tenantDbUrl = 'postgresql://postgres:javvy@localhost:5432/zemifix_tenant_gpha_6927_60a60844?schema=public';
  const tenantPrisma = new DevPrismaClient({
    datasources: { db: { url: tenantDbUrl } },
  });

  console.log('--- 1. SINGLE-TENANT DEV DATABASE (zemifix_dev) ---');
  const devCompany = await devPrisma.company.findFirst({ select: { name: true, legalName: true } });
  const devBranches = await devPrisma.branch.findMany({ select: { name: true, code: true } });
  const devWorkOrdersCount = await devPrisma.workOrder.count();
  const devAssetsCount = await devPrisma.asset.count();
  const devInvoicesCount = await devPrisma.invoice.count();
  const devPartsCount = await devPrisma.part.count();
  const devUsersCount = await devPrisma.user.count();

  console.log(`  Company Name: ${devCompany?.name} (${devCompany?.legalName})`);
  console.log(`  Branches: ${devBranches.map((b) => `${b.name} [${b.code}]`).join(', ')}`);
  console.log(`  Work Orders Count: ${devWorkOrdersCount}`);
  console.log(`  Assets Count: ${devAssetsCount}`);
  console.log(`  Invoices Count: ${devInvoicesCount}`);
  console.log(`  Parts Count: ${devPartsCount}`);
  console.log(`  Active Users Count: ${devUsersCount}`);

  console.log('\n--- 2. DEDICATED GPHA TENANT DATABASE (zemifix_tenant_gpha_6927_60a60844) ---');
  const tenantCompany = await tenantPrisma.company.findFirst({ select: { name: true, legalName: true, modes: true } });
  const tenantBranches = await tenantPrisma.branch.findMany({ select: { name: true, code: true } });
  const tenantWorkOrdersCount = await tenantPrisma.workOrder.count();
  const tenantAssetsCount = await tenantPrisma.asset.count();
  const tenantInvoicesCount = await tenantPrisma.invoice.count();
  const tenantPartsCount = await tenantPrisma.part.count();
  const tenantUsersCount = await tenantPrisma.user.count();

  console.log(`  Company Name: ${tenantCompany?.name} (${tenantCompany?.legalName})`);
  console.log(`  Modes: ${JSON.stringify(tenantCompany?.modes)}`);
  console.log(`  Branches: ${tenantBranches.map((b) => `${b.name} [${b.code}]`).join(', ')}`);
  console.log(`  Work Orders Count: ${tenantWorkOrdersCount}`);
  console.log(`  Assets Count: ${tenantAssetsCount}`);
  console.log(`  Invoices Count: ${tenantInvoicesCount}`);
  console.log(`  Parts Count: ${tenantPartsCount}`);
  console.log(`  Users Count: ${tenantUsersCount}`);

  await devPrisma.$disconnect();
  await tenantPrisma.$disconnect();
  process.exit(0);
}

auditDashboardDataSources().catch((err) => {
  console.error('Audit Error:', err);
  process.exit(1);
});
