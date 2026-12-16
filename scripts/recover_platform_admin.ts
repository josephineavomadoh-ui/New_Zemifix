import 'dotenv/config';
import readline from 'readline';
import { platformPrisma } from '../src/lib/platformPrisma';
import { hashPlatformPassword } from '../src/lib/platformAuth';
import { logPlatformAudit } from '../src/lib/platformAuditService';

export async function recoverPlatformAdminPassword(params: {
  email: string;
  newPassword: string;
  clientIp?: string;
}): Promise<{ success: boolean; message: string; adminId?: string }> {
  const cleanEmail = params.email?.trim().toLowerCase();
  const { newPassword, clientIp = '127.0.0.1-cli' } = params;

  if (!cleanEmail) {
    return { success: false, message: 'Administrator email is required.' };
  }

  if (!newPassword || newPassword.length < 12) {
    return { success: false, message: 'Invalid new password. Minimum 12 characters required for Platform Super Admin recovery.' };
  }

  try {
    const admin = await platformPrisma.platformUser.findUnique({
      where: { email: cleanEmail },
      include: { role: true },
    });

    if (!admin) {
      await logPlatformAudit({
        action: 'PLATFORM_ADMIN_RECOVERY_FAILED',
        targetResource: 'PlatformUser',
        outcome: 'FAILURE',
        clientIp,
        payload: { email: cleanEmail, reason: 'Administrator account not found' },
      });
      return { success: false, message: `Account not found for email: ${cleanEmail}` };
    }

    if (!admin.isActive) {
      await logPlatformAudit({
        platformUserId: admin.id,
        action: 'PLATFORM_ADMIN_RECOVERY_FAILED',
        targetResource: 'PlatformUser',
        outcome: 'FAILURE',
        clientIp,
        payload: { email: cleanEmail, reason: 'Administrator account is inactive/suspended' },
      });
      return { success: false, message: `Administrator account is inactive or suspended: ${cleanEmail}` };
    }

    // Hash new password using compatible bcrypt cost factor 10
    const passwordHash = await hashPlatformPassword(newPassword);

    // Update ONLY passwordHash and updatedAt on existing administrator record
    await platformPrisma.platformUser.update({
      where: { id: admin.id },
      data: {
        passwordHash,
        updatedAt: new Date(),
      },
    });

    // Revoke all existing active Platform Admin sessions for security
    const revokedCount = await platformPrisma.platformSession.updateMany({
      where: {
        platformUserId: admin.id,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    // Write tamper-evident audit record
    await logPlatformAudit({
      platformUserId: admin.id,
      action: 'PLATFORM_ADMIN_PASSWORD_RECOVERED',
      targetResource: 'PlatformUser',
      targetResourceId: admin.id,
      outcome: 'SUCCESS',
      clientIp,
      payload: {
        email: cleanEmail,
        roleCode: admin.role?.code ?? 'SUPER_ADMIN',
        revokedSessionsCount: revokedCount.count,
        mfaPreserved: admin.mfaEnabled,
      },
    });

    return {
      success: true,
      message: `Platform Super Administrator password successfully recovered for ${admin.name} (${cleanEmail}).`,
      adminId: admin.id,
    };
  } catch (err: any) {
    await logPlatformAudit({
      action: 'PLATFORM_ADMIN_RECOVERY_ERROR',
      targetResource: 'PlatformUser',
      outcome: 'FAILURE',
      clientIp,
      payload: { email: cleanEmail, error: err.message },
    });
    return { success: false, message: `Recovery error: ${err.message}` };
  }
}

async function main() {
  const platformUrl = process.env.PLATFORM_DATABASE_URL;
  if (!platformUrl || !platformUrl.includes('zemifix_platform_dev')) {
    console.error('CRITICAL ERROR: PLATFORM_DATABASE_URL must be configured and target zemifix_platform_dev.');
    process.exit(1);
  }

  try {
    await platformPrisma.$connect();
  } catch (err: any) {
    console.error('CRITICAL ERROR: Unable to connect to platform database:', err.message);
    process.exit(1);
  }

  // Support non-interactive CLI overrides via environment variables (RECOVER_ADMIN_EMAIL & RECOVER_ADMIN_PASSWORD)
  const envEmail = process.env.RECOVER_ADMIN_EMAIL;
  const envPassword = process.env.RECOVER_ADMIN_PASSWORD;

  if (envEmail && envPassword) {
    console.log('=== ZemiFix SaaS Platform Admin Password Recovery (Environment Mode) ===');
    const result = await recoverPlatformAdminPassword({
      email: envEmail,
      newPassword: envPassword,
      clientIp: '127.0.0.1-env',
    });
    console.log(`\nResult: ${result.success ? 'SUCCESS' : 'FAILED'}`);
    console.log(`Message: ${result.message}`);
    await platformPrisma.$disconnect();
    process.exit(result.success ? 0 : 1);
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const question = (query: string): Promise<string> => {
    return new Promise((resolve) => rl.question(query, resolve));
  };

  console.log('=== ZemiFix SaaS Platform Super Administrator Password Recovery CLI ===');
  const defaultEmail = process.env.INITIAL_ADMIN_EMAIL || 'akuviavomadoh@gmail.com';
  const emailInput = await question(`Enter Administrator Email [${defaultEmail}]: `);
  const email = emailInput.trim() || defaultEmail;

  const password = await new Promise<string>((resolve) => {
    process.stdout.write('Enter New Administrator Password (min 12 chars): ');
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    let pwd = '';
    const listener = (chunk: Buffer) => {
      const code = chunk[0];
      if (code === 13 || code === 10) {
        if (process.stdin.isTTY) {
          process.stdin.setRawMode(false);
        }
        process.stdin.removeListener('data', listener);
        process.stdout.write('\n');
        resolve(pwd);
      } else if (code === 127 || code === 8) {
        if (pwd.length > 0) {
          pwd = pwd.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else if (code === 3) {
        process.exit();
      } else {
        pwd += String.fromCharCode(code);
        process.stdout.write('*');
      }
    };
    process.stdin.on('data', listener);
  });

  rl.close();

  console.log('\nProcessing secure password recovery...');
  const result = await recoverPlatformAdminPassword({
    email,
    newPassword: password,
    clientIp: '127.0.0.1-cli',
  });

  console.log(`\nResult: ${result.success ? 'SUCCESS' : 'FAILED'}`);
  console.log(`Message: ${result.message}`);

  await platformPrisma.$disconnect();
  process.exit(result.success ? 0 : 1);
}

if (process.argv[1] && process.argv[1].includes('recover_platform_admin')) {
  main().catch((err) => {
    console.error('Recovery execution error:', err);
    process.exit(1);
  });
}
