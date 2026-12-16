const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const res = await prisma.company.updateMany({
    data: {
      modes: {
        facility: true,
        contractor: false,
      },
    },
  });
  console.log('Updated company modes to facility-only:', res);
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
