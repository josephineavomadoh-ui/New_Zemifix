import { jwtVerify } from 'jose';

export interface EdgeSessionPayload {
  userId: string;
  email: string;
  role: string;
  branchId: string;
  departmentId: string | null;
  accessScope: string;
  tenantId?: string;
  tenantSlug?: string;
  dbName?: string;
  isDemoSession?: true;
}

const JWT_ISSUER = 'zemifix-cmms';
const JWT_AUDIENCE = 'zemifix-staff';

function getEdgeJwtSecret(): Uint8Array {
  const raw = process.env.SESSION_SECRET;

  if (!raw || raw.trim().length < 32) {
    throw new Error('[AUTH] SESSION_SECRET is missing or too short.');
  }

  return new TextEncoder().encode(raw);
}

export async function verifyEdgeSessionToken(
  token: string
): Promise<EdgeSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getEdgeJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    });

    if (
      typeof payload.userId !== 'string' || !payload.userId ||
      typeof payload.email !== 'string' || !payload.email ||
      typeof payload.role !== 'string' || !payload.role ||
      typeof payload.branchId !== 'string' || !payload.branchId ||
      typeof payload.accessScope !== 'string' || !payload.accessScope
    ) {
      return null;
    }

    const rawIsDemo = payload.isDemoSession;

    if (rawIsDemo !== undefined && rawIsDemo !== true) {
      return null;
    }

    return {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      branchId: payload.branchId,
      departmentId:
        (payload.departmentId as string | null | undefined) ?? null,
      accessScope: payload.accessScope,
      tenantId: payload.tenantId as string | undefined,
      tenantSlug: payload.tenantSlug as string | undefined,
      dbName: payload.dbName as string | undefined,
      ...(rawIsDemo === true ? { isDemoSession: true as const } : {}),
    };
  } catch {
    return null;
  }
}
