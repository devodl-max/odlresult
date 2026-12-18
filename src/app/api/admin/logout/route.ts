import { NextResponse } from 'next/server';
import { clearAdminSessionCookie, getAdminSession, isAdminRole } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export async function POST() {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await logAudit({ adminId: session.id, action: 'ADMIN_LOGOUT', resource: 'AUTH', details: 'Admin logged out' });
  await clearAdminSessionCookie();
  return NextResponse.json({ success: true });
}
