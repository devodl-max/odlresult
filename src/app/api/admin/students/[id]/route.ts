import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatDobValue, isValidIsoDob } from '@/lib/date-utils';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

/** Edit one student's name, date of birth or roll number. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { name?: string; dob?: string; rollNumber?: string };

  const current = await db.student.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

  const data: { name?: string; dob?: string; rollNumber?: string } = {};
  const changes: string[] = [];

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (!name) return NextResponse.json({ error: 'Name cannot be empty.' }, { status: 400 });
    if (name !== current.name) { data.name = name; changes.push(`name "${current.name}" → "${name}"`); }
  }

  if (body.dob !== undefined && String(body.dob).trim()) {
    const dob = formatDobValue(String(body.dob).trim());
    if (!isValidIsoDob(dob)) {
      return NextResponse.json({ error: 'Invalid Date of Birth. Use DD/MM/YYYY.' }, { status: 400 });
    }
    if (dob !== current.dob) { data.dob = dob; changes.push(`DOB ${current.dob || '(none)'} → ${dob}`); }
  }

  if (body.rollNumber !== undefined) {
    const roll = String(body.rollNumber).trim();
    if (!roll) return NextResponse.json({ error: 'Roll number cannot be empty.' }, { status: 400 });
    if (roll !== current.rollNumber) {
      const clash = await db.student.findFirst({ where: { rollNumber: roll, NOT: { id } }, select: { regNumber: true } });
      if (clash) return NextResponse.json({ error: `Roll number ${roll} already belongs to ${clash.regNumber}.` }, { status: 409 });
      data.rollNumber = roll;
      changes.push(`roll ${current.rollNumber} → ${roll}`);
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ success: true, changed: false, message: 'No changes.' });
  }

  await db.student.update({ where: { id }, data });
  await logAudit({
    adminId: session.id,
    action: 'STUDENT_EDIT',
    resource: 'STUDENTS',
    details: `Edited ${current.regNumber}: ${changes.join('; ')}`,
  });

  return NextResponse.json({ success: true, changed: true, changes });
}
