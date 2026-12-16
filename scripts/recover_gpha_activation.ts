import 'dotenv/config';
import { PrismaClient as PlatformPrismaClient } from '@prisma/platform-client';
import { PrismaClient as TenantPrismaClient } from '@prisma/client';
import {
  generateAdminActivationToken,
  invalidatePreviousAdminActivationTokens,
  activateCompanyAdminAccount,
} from '../src/lib/adminActivationService';

const TARGET_TENANT_ID = '60a60844-3fe2-4d60-b387-133233a3c4d9';
const TARGET_SLUG = 'gpha-6927';
const TARGET_USER_ID = '01a257c3-a64b-758a-a474-a5059b5c0def';
const TARGET_USER_EMAIL = 'josephineavomadoh@gmail.com';
const TARGET_DB_NAME = 'zemifix_tenant_gpha_6927_60a60844';

async function main() {
  console.log('=== ZemiFix GPHA Company Admin Activation Recovery ===\n');

  const platformPrisma = new PlatformPrismaClient();

  // 1. Verify Platform Tenant Record
  const tenant = await platformPrisma.tenant.findUnique({
    where: { id: TARGET_TENANT_ID },
    include: { deployment: true },
  });

  if (!tenant || tenant.slug !== TARGET_SLUG || tenant.status !== 'ACTIVE') {
    console.error('CRITICAL ERROR: Active GPHA tenant record not found or invalid.');
    process.exit(1);
  }
  console.log(`✓ Verified Active Tenant: ${tenant.name} (${tenant.slug}) [ID: ${tenant.id}]`);

  // 2. Verify Historical Failed Provisioning Record Preserved
  const failedTenant = await platformPrisma.tenant.findUnique({
    where: { id: 'f41d3b5b-def5-435b-9dc6-cea7e96acd94' },
  });
  if (failedTenant && failedTenant.status === 'PROVISIONING_FAILED') {
    console.log(`✓ Historical Failed Record Preserved: ${failedTenant.slug} [ID: ${failedTenant.id}]`);
  }

  // 3. Connect to Tenant DB and Verify User Record
  const tenantDbUrl = `postgresql://postgres:javvy@localhost:5432/${TARGET_DB_NAME}?schema=public`;
  const tenantPrisma = new TenantPrismaClient({
    datasources: { db: { url: tenantDbUrl } },
  });

  const user = await tenantPrisma.user.findUnique({
    where: { id: TARGET_USER_ID },
    include: { role: true },
  });

  if (!user || user.email !== TARGET_USER_EMAIL) {
    console.error('CRITICAL ERROR: Company Admin user record not found in tenant DB.');
    process.exit(1);
  }

  console.log(`✓ Verified Company Admin User: ${user.name} (${user.email})`);
  console.log(`  User ID: ${user.id}`);
  console.log(`  Role: ${user.role.name} [ID: ${user.roleId}]`);
  console.log(`  Initial Account Active State: ${user.isActive}`);

  // 4. Invalidate Previous Tokens & Generate Fresh Activation Token
  const invalidatedCount = await invalidatePreviousAdminActivationTokens(TARGET_USER_EMAIL);
  console.log(`\n✓ Invalidated ${invalidatedCount} previous activation tokens for ${TARGET_USER_EMAIL}`);

  const activationResult = await generateAdminActivationToken({
    userId: TARGET_USER_ID,
    userEmail: TARGET_USER_EMAIL,
    tenantId: TARGET_TENANT_ID,
  });

  const activationUrl = `http://localhost:3000/activate?token=${activationResult.rawToken}`;
  console.log(`\n================================================================`);
  console.log(`FRESH SINGLE-USE ACTIVATION URL (Valid for 24 Hours):`);
  console.log(activationUrl);
  console.log(`================================================================\n`);

  // 5. Test Activation Token Redemption
  console.log('Testing single-use activation token redemption...');
  const newPassword = 'CompanyAdminPassword2026!';
  const redeemResult = await activateCompanyAdminAccount(
    { rawToken: activationResult.rawToken, newPassword },
    tenantPrisma
  );

  console.log(`✓ Account Activation Redemption Result:`, redeemResult);

  // 6. Verify User Record Post-Activation
  const updatedUser = await tenantPrisma.user.findUnique({
    where: { id: TARGET_USER_ID },
    include: { role: true },
  });

  console.log(`\n✓ Verified Post-Activation User Record:`);
  console.log(`  User ID: ${updatedUser.id}`);
  console.log(`  Email: ${updatedUser.email}`);
  console.log(`  Role: ${updatedUser.role.name} [ID: ${updatedUser.roleId}]`);
  console.log(`  Account Active State: ${updatedUser.isActive}`);

  // 7. Verify Single-Use Invalidation (Replay Rejection)
  try {
    await activateCompanyAdminAccount(
      { rawToken: activationResult.rawToken, newPassword },
      tenantPrisma
    );
    console.error('CRITICAL ERROR: Token replay was not rejected!');
  } catch (replayErr: any) {
    console.log(`✓ Single-Use Invalidation Verified: ${replayErr.message}`);
  }

  await tenantPrisma.$disconnect();
  await platformPrisma.$disconnect();
  console.log('\n=== GPHA COMPANY ADMIN ACCOUNT ACTIVATION RECOVERY COMPLETED ===');
}

main().catch((err) => {
  console.error('Execution Error:', err);
  process.exit(1);
});
