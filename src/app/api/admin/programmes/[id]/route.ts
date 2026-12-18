import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/audit';

const ALLOWED_ROLES = new Set(['ADMIN', 'SUPER_ADMIN']);

export async function PUT(
  req: NextRequest,
  { params: paramsPromise }: { params: Promise<{ id: string }> }
) {
  const params = await paramsPromise;
  const session = await getAdminSession();
  if (!session || !ALLOWED_ROLES.has(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { code, name, department, faculty, duration, status } = await req.json();

    const existing = await db.programme.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: 'Programme not found' }, { status: 404 });
    }

    const cleanCode = code ? code.trim().toUpperCase() : existing.code;

    // If changing code, check uniqueness
    if (cleanCode !== existing.code) {
      const codeTaken = await db.programme.findUnique({ where: { code: cleanCode } });
      if (codeTaken) {
        return NextResponse.json({ error: `Programme code '${cleanCode}' is already taken.` }, { status: 400 });
      }
    }

    const updated = await db.programme.update({
      where: { id: params.id },
      data: {
        code: cleanCode,
        name: name ? name.trim() : existing.name,
        department: (faculty || department || existing.department).trim(),
        duration: duration ? duration.trim() : existing.duration,
        status: status || existing.status,
      },
    });

    await logAudit({
      adminId: session.id,
      action: 'UPDATE_PROGRAMME',
      resource: 'PROGRAMMES',
      details: `Updated programme ${updated.code} - ${updated.name} (Status: ${updated.status})`,
    });

    return NextResponse.json({ success: true, programme: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update programme' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params: paramsPromise }: { params: Promise<{ id: string }> }
) {
  const params = await paramsPromise;
  const session = await getAdminSession();
  if (!session || !ALLOWED_ROLES.has(session.role)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const url = new URL(req.url);
    const force = url.searchParams.get('force') === 'true';

    const prog = await db.programme.findUnique({
      where: { id: params.id },
      include: {
        _count: {
          select: { students: true, courses: true, resultBatches: true },
        },
      },
    });

    if (!prog) {
      return NextResponse.json({ error: 'Programme not found' }, { status: 404 });
    }

    const totalRelatedRecords =
      prog._count.students + prog._count.courses + prog._count.resultBatches;

    // If related records exist and force is not set, return notification
    if (totalRelatedRecords > 0 && !force) {
      return NextResponse.json(
        {
          success: false,
          canDelete: false,
          hasDependencies: true,
          totalDependencies: totalRelatedRecords,
          message:
            'This programme is linked to existing student/result records.',
        },
        { status: 400 }
      );
    }

    // Force delete mode: unlink/clean dependent records first
    // Force delete removes the programme's students and every result attached to them, in one transaction.
    // Grade cards and course results reference students / courses without cascading, so they go first.
    const outcome = await db.$transaction(async (tx) => {
      if (totalRelatedRecords > 0 && force) {
        const studentIds = (await tx.student.findMany({ where: { programmeId: params.id }, select: { id: true } })).map((s) => s.id);
        const courseIds = (await tx.course.findMany({ where: { programmeId: params.id }, select: { id: true } })).map((c) => c.id);
        await tx.gradeCard.deleteMany({ where: { studentId: { in: studentIds } } });
        await tx.semesterResult.deleteMany({ where: { studentId: { in: studentIds } } });
        // Courses still used by other programmes' results are kept
        await tx.course.deleteMany({ where: { id: { in: courseIds }, courseResults: { none: {} } } });
        await tx.course.updateMany({ where: { programmeId: params.id }, data: { status: 'INACTIVE' } });
        await tx.semesterResult.deleteMany({ where: { resultBatch: { programmeId: params.id } } });
        await tx.resultBatch.deleteMany({ where: { programmeId: params.id } });
        await tx.student.deleteMany({ where: { programmeId: params.id } });
      }
      const stillLinked = await tx.course.count({ where: { programmeId: params.id } });
      if (stillLinked > 0) {
        await tx.programme.update({ where: { id: params.id }, data: { status: 'INACTIVE' } });
        return 'deactivated (its courses are used by other programmes)';
      }
      await tx.programme.delete({ where: { id: params.id } });
      return 'deleted';
    });

    await logAudit({
      adminId: session.id,
      action: 'DELETE_PROGRAMME',
      resource: 'PROGRAMMES',
      details: `Programme ${prog.code} - ${prog.name} ${outcome}${force ? ' (Force Delete)' : ''}`,
    });

    return NextResponse.json({
      success: true,
      message: `Programme ${prog.code} ${outcome}.`,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete programme' }, { status: 500 });
  }
}
