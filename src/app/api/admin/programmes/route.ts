import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/audit';

const ALLOWED_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

export async function GET() {
  const session = await getAdminSession();
  if (!session || !ALLOWED_ROLES.has(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const programmes = await db.programme.findMany({
    orderBy: { code: 'asc' },
    include: { _count: { select: { students: true, courses: true, resultBatches: true } } },
  });

  return NextResponse.json({ success: true, programmes });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session || !ALLOWED_ROLES.has(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { code, name, department, faculty, duration, status } = await req.json();

    if (!code || !name) {
      return NextResponse.json({ error: 'Programme Code and Name are required.' }, { status: 400 });
    }

    const cleanCode = code.trim().toUpperCase();

    // Check code uniqueness
    const existing = await db.programme.findUnique({ where: { code: cleanCode } });
    if (existing) {
      return NextResponse.json({ error: `Programme code '${cleanCode}' already exists.` }, { status: 400 });
    }

    const prog = await db.programme.create({
      data: {
        code: cleanCode,
        name: name.trim(),
        department: (faculty || department || 'Faculty of Management Studies').trim(),
        duration: (duration || '2 Years').trim(),
        status: status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      },
    });

    await logAudit({
      adminId: session.id,
      action: 'CREATE_PROGRAMME',
      resource: 'PROGRAMMES',
      details: `Created programme ${prog.code} - ${prog.name}`,
    });

    return NextResponse.json({ success: true, programme: prog });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create programme' }, { status: 500 });
  }
}
