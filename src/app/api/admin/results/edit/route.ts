import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { logAudit } from '@/lib/audit';
import { computeCourseResult, calculateSemesterResult, componentMinimumApplies } from '@/lib/grading';
import { courseMaxes } from '@/lib/course-maxes';

export const dynamic = 'force-dynamic';

interface EditCourse {
  courseResultId: string;
  internal: number | null; // null = assignment not submitted (NS)
  external: number | null; // null = absent in end-term (AB)
  rw?: boolean; // result withheld
}

/** Edit marks for one semester result; grades, grade points, SGPA and result status are recomputed. */
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { semesterResultId?: string; courses?: EditCourse[] };
  if (!body.semesterResultId || !Array.isArray(body.courses)) {
    return NextResponse.json({ error: 'semesterResultId and courses are required.' }, { status: 400 });
  }

  const sr = await db.semesterResult.findUnique({
    where: { id: body.semesterResultId },
    include: { student: true, courseResults: { include: { course: true } } },
  });
  if (!sr) return NextResponse.json({ error: 'Result not found.' }, { status: 404 });

  const editById = new Map(body.courses.map((c) => [c.courseResultId, c]));
  const changes: string[] = [];
  const updates: { id: string; data: any }[] = [];

  for (const cr of sr.courseResults) {
    const edit = editById.get(cr.id);
    if (!edit) continue;
    const m = courseMaxes(cr.course.code);

    // Validate the entered numbers against each component's maximum
    const internal = edit.internal === null || edit.internal === undefined ? null : Number(edit.internal);
    const external = edit.external === null || edit.external === undefined ? null : Number(edit.external);
    if (internal !== null && (!Number.isFinite(internal) || internal < 0 || internal > m.maxInternal + 1e-9)) {
      return NextResponse.json({ error: `${cr.course.code}: assignment mark must be between 0 and ${m.maxInternal}.` }, { status: 400 });
    }
    if (!m.internalOnly && external !== null && (!Number.isFinite(external) || external < 0 || external > m.maxExternal + 1e-9)) {
      return NextResponse.json({ error: `${cr.course.code}: end-term mark must be between 0 and ${m.maxExternal}.` }, { status: 400 });
    }

    const computed = computeCourseResult({
      internal,
      external: m.internalOnly ? null : external,
      maxInternal: m.maxInternal,
      maxExternal: m.maxExternal,
      maxTotal: m.maxTotal,
      internalOnly: m.internalOnly,
      rw: !!edit.rw,
      componentMinimum: componentMinimumApplies(sr.academicSession),
    });

    const before = `${cr.internalMarks ?? '-'}/${cr.externalMarks ?? '-'} ${cr.finalGrade || cr.status}`;
    const after = `${internal ?? '-'}/${external ?? '-'} ${computed.finalGrade || computed.status}`;
    if (before !== after) changes.push(`${cr.course.code}: ${before} → ${after}`);

    updates.push({
      id: cr.id,
      data: {
        internalMarks: internal,
        externalMarks: m.internalOnly ? null : external,
        totalMarks: computed.totalMarks,
        assignmentGrade: computed.assignmentGrade,
        endTermGrade: computed.endTermGrade,
        finalGrade: computed.finalGrade,
        gradePoint: computed.gradePoint,
        status: computed.status,
        remarks: computed.remarks,
      },
    });
  }

  if (updates.length === 0) {
    return NextResponse.json({ error: 'No matching courses to edit.' }, { status: 400 });
  }

  // Recompute the semester SGPA and result from the new course grades
  const newByCr = new Map(updates.map((u) => [u.id, u.data]));
  const semesterCourses = sr.courseResults.map((cr) => {
    const nu = newByCr.get(cr.id);
    const credits = cr.credits ?? cr.course.credits ?? 4;
    return nu
      ? { credits, gradePoint: nu.gradePoint as number | null, status: nu.status as string }
      : { credits, gradePoint: cr.gradePoint, status: cr.status };
  });
  const { sgpa, resultStatus } = calculateSemesterResult(semesterCourses);

  await db.$transaction([
    ...updates.map((u) => db.courseResult.update({ where: { id: u.id }, data: u.data })),
    db.semesterResult.update({ where: { id: sr.id }, data: { sgpa, resultStatus } }),
  ]);

  await logAudit({
    adminId: session.id,
    action: 'RESULT_EDIT',
    resource: 'RESULTS',
    details: `Edited ${sr.student.regNumber} Sem ${sr.semester}: ${changes.length ? changes.join('; ') : 'no mark change'} → SGPA ${sgpa ?? '—'} ${resultStatus}`,
  });

  return NextResponse.json({ success: true, changed: changes.length > 0, changes, sgpa, resultStatus });
}
