import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession } from '@/lib/student-auth';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { buildGradeCardFilename } from '@/lib/pdf-generator';
import { getGradeCardPdf, gradeCardInclude } from '@/lib/grade-card-service';

export const dynamic = 'force-dynamic';

/**
 * Official grade card(s) for the student's latest examination session.
 * A student who sat two semesters in one session (e.g. a backlog paper) gets one page per semester.
 */
export async function GET(req: NextRequest) {
  try {
    const studentSession = await getStudentSession();
    const adminSession = studentSession ? null : await getAdminSession();
    if (!studentSession && !(adminSession && isAdminRole(adminSession.role))) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Students only ever get their own record; admins may preview any student
    const studentId = studentSession ? studentSession.studentId : new URL(req.url).searchParams.get('studentId');
    if (!studentId) {
      return NextResponse.json({ error: 'Student ID is required' }, { status: 400 });
    }

    const results = await db.semesterResult.findMany({
      where: { studentId, status: 'PUBLISHED' },
      include: gradeCardInclude,
      orderBy: [{ resultBatch: { publishedAt: 'desc' } }, { createdAt: 'desc' }],
    });
    if (results.length === 0) {
      return NextResponse.json({ error: 'No published results found' }, { status: 404 });
    }

    const latestSession = results[0].examSession;
    const latest = results.filter((r) => r.examSession === latestSession);
    const pdf = await getGradeCardPdf(latest);

    const filename =
      latest.length === 1
        ? buildGradeCardFilename(latest[0].student.regNumber, latest[0].semester)
        : `SSU_Grade_Cards_${latest[0].student.regNumber.replace(/[^A-Za-z0-9_-]+/g, '')}_${latestSession.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[Download Result API Error]:', error);
    return NextResponse.json({ error: 'Failed to download result' }, { status: 500 });
  }
}
