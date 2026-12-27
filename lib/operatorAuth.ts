import { cookies } from 'next/headers';
import { eq } from 'drizzle-orm';
import { sessions, users } from '@/apps/mobile/server/src/db/schema';
import { verifyAccessToken } from '@/apps/mobile/server/src/lib/auth';
import { getMobileDb } from '@/lib/mobileDb';

export const ADMIN_SESSION_COOKIE = 'top1_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function parseOperatorEmails(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  return new Set(
    raw
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isOperatorUser(
  user: { role?: string | null; email: string },
  envEmails: string | undefined = process.env.TOP1_OPERATOR_EMAILS
): boolean {
  if (user.role === 'operator') return true;
  const allowlist = parseOperatorEmails(envEmails);
  return allowlist.has(user.email.trim().toLowerCase());
}

export function buildAdminSessionCookie(
  token: string | null,
  secure: boolean = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
): string {
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${token ?? ''}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${token ? ADMIN_SESSION_TTL_SECONDS : 0}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export type OperatorSessionResult =
  | { state: 'signed-out' }
  | { state: 'denied' }
  | { state: 'unavailable' }
  | {
      state: 'ready';
      user: {
        id: string;
        email: string;
        displayName: string;
        role: string;
      };
    };

export async function getOperatorSession(): Promise<OperatorSessionResult> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!token) return { state: 'signed-out' };

    const verified = verifyAccessToken(token);
    if (!verified.ok) return { state: 'signed-out' };

    const db = await getMobileDb();
    const [row] = await db
      .select({
        sessionId: sessions.id,
        revokedAt: sessions.revokedAt,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.id, verified.payload.sid))
      .limit(1);

    if (
      !row ||
      row.userId !== verified.payload.sub ||
      row.revokedAt ||
      Date.parse(row.expiresAt) <= Date.now()
    ) {
      return { state: 'signed-out' };
    }

    if (!isOperatorUser({ role: row.role, email: row.email })) {
      return { state: 'denied' };
    }

    return {
      state: 'ready',
      user: {
        id: row.userId,
        email: row.email,
        displayName: row.displayName,
        role: row.role,
      },
    };
  } catch {
    return { state: 'unavailable' };
  }
}
