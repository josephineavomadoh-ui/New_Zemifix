require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

async function inspectGrants() {
  const dbName = 'zemifix_tenant_zempiski_hotel_80f3fa63';

  // 1. Connect as postgres admin
  const adminUrl = `postgresql://postgres:javvy@localhost:5432/${dbName}?schema=public`;
  const adminPrisma = new PrismaClient({ datasources: { db: { url: adminUrl } } });

  console.log(`=== Inspecting PostgreSQL Ownership and Grants for ${dbName} ===\n`);

  const [tableOwner] = await adminPrisma.$queryRaw`
    SELECT tableowner, tablename
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename = 'users';
  `;
  console.log('1. Table Owner for public.users:', tableOwner);

  const tablePermissions = await adminPrisma.$queryRaw`
    SELECT grantee, privilege_type
    FROM information_schema.role_table_grants
    WHERE table_schema = 'public' AND table_name = 'users';
  `;
  console.log('2. Grants on public.users:', tablePermissions);

  const defaultPrivileges = await adminPrisma.$queryRaw`
    SELECT defaclrole::regrole as grantor, defaclacl
    FROM pg_default_acl;
  `;
  console.log('3. Default Privileges (pg_default_acl):', defaultPrivileges);

  await adminPrisma.$disconnect();

  // 2. Test connection as zemifix_app_user
  console.log('\n=== Testing SELECT/UPDATE as zemifix_app_user ===');
  const runtimeUrl = `postgresql://zemifix_app_user:javvy@localhost:5432/${dbName}?schema=public`;
  const runtimePrisma = new PrismaClient({ datasources: { db: { url: runtimeUrl } } });

  try {
    const user = await runtimePrisma.user.findFirst();
    console.log('zemifix_app_user SELECT user success:', user ? user.email : 'None');
  } catch (err) {
    console.error('zemifix_app_user SELECT failed:', err.message);
  }

  try {
    await runtimePrisma.user.updateMany({
      where: { email: 'nonexistent@test.com' },
      data: { isActive: false },
    });
    console.log('zemifix_app_user UPDATE test succeeded.');
  } catch (err) {
    console.error('zemifix_app_user UPDATE failed:', err.message);
  }

  await runtimePrisma.$disconnect();
  process.exit(0);
}

inspectGrants().catch((err) => {
  console.error('Inspection Error:', err);
  process.exit(1);
});
