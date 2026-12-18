import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { comparePassword, createAdminToken, setAdminSessionCookie } from '@/lib/auth';
import {
  ADMIN_LOCKOUT,
  checkRateLimit,
  clearFailedAttempts,
  getClientIp,
  isLockedOut,
  recordFailedAttempt,
} from '@/lib/rate-limit';
import { logAudit } from '@/lib/audit';

const ALLOWED_ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateLimit = await checkRateLimit(`admin_login:${ip}`, 5, 300); // 5 attempts per 5 minutes

    if (!rateLimit.success) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please wait 5 minutes.' },
        { status: 429 }
      );
    }

    const { email, password } = (await req.json().catch(() => ({}))) || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();
    const lockoutKey = `admin:${cleanEmail}`;

    if (await isLockedOut(lockoutKey, ADMIN_LOCKOUT.maxFailures)) {
      await logAudit({ action: 'ADMIN_LOGIN_LOCKED', resource: 'AUTH', details: `Login blocked for locked account ${cleanEmail}`, ipAddress: ip });
      return NextResponse.json(
        { error: 'Too many failed attempts for this account. Please wait 15 minutes.' },
        { status: 429 }
      );
    }

    const admin = await db.adminUser.findUnique({
      where: { email: cleanEmail },
    });

    if (!admin) {
      await recordFailedAttempt(lockoutKey, ADMIN_LOCKOUT.windowSeconds);
      await logAudit({ action: 'ADMIN_LOGIN_FAILED', resource: 'AUTH', details: `Failed login attempt for ${cleanEmail}`, ipAddress: ip });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (!ALLOWED_ADMIN_ROLES.has(admin.role)) {
      await logAudit({ adminId: admin.id, action: 'ADMIN_LOGIN_FAILED', resource: 'AUTH', details: 'Unauthorized role attempt', ipAddress: ip });
      return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
    }

    const isValid = await comparePassword(password, admin.passwordHash);

    if (!isValid) {
      await recordFailedAttempt(lockoutKey, ADMIN_LOCKOUT.windowSeconds);
      await logAudit({ adminId: admin.id, action: 'ADMIN_LOGIN_FAILED', resource: 'AUTH', details: 'Invalid password', ipAddress: ip });
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    await clearFailedAttempts(lockoutKey);

    const token = await createAdminToken({
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });

    await setAdminSessionCookie(token);
    await logAudit({ adminId: admin.id, action: 'ADMIN_LOGIN_SUCCESS', resource: 'AUTH', details: 'Successful admin login', ipAddress: ip });

    return NextResponse.json({
      success: true,
      admin: { name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (error) {
    console.error('[Admin Login Error]:', error);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
