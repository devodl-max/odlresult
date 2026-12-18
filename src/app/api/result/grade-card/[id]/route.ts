import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { buildGradeCardFilename } from '@/lib/pdf-generator';
import { getStudentSession } from '@/lib/student-auth';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { getGradeCardPdf, gradeCardInclude } from '@/lib/grade-card-service';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'Result ID is required' }, { status: 400 });
    }

    // Student session, or an admin previewing a result
    const studentSession = await getStudentSession();
    const adminSession = studentSession ? null : await getAdminSession();
    if (!studentSession && !(adminSession && isAdminRole(adminSession.role))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const result = await db.semesterResult.findUnique({ where: { id }, include: gradeCardInclude });

    // Students get the same answer for "not yours" and "not published" so IDs can't be probed
    if (!result || (studentSession && (result.studentId !== studentSession.studentId || result.status !== 'PUBLISHED'))) {
      return NextResponse.json({ error: 'Grade card not found' }, { status: 404 });
    }

    const pdf = await getGradeCardPdf([result]);
    const filename = buildGradeCardFilename(result.student.regNumber, result.semester);

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[GradeCard API Error]:', error);
    return NextResponse.json({ error: 'Failed to download Grade Card' }, { status: 500 });
  }
}
