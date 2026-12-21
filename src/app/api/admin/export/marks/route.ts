import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { formatGradePoint, formatSgpa } from '@/lib/grading';

export const dynamic = 'force-dynamic';

const gradeCardInclude = {
  programme: true,
  semesterResults: {
    include: {
      student: { include: { programme: true } },
      courseResults: { include: { course: true } },
    },
    orderBy: { student: { regNumber: 'asc' } },
  },
} as const;

/** Downloads marks for one batch (?batchId=) or every batch (one sheet each) as Excel. */
export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const batchId = url.searchParams.get('batchId');

  const batches = await db.resultBatch.findMany({
    where: batchId ? { id: batchId } : undefined,
    orderBy: { createdAt: 'asc' },
    include: gradeCardInclude as any,
  });

  if (batches.length === 0) {
    return NextResponse.json({ error: 'No results to export yet.' }, { status: 404 });
  }

  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const b of batches as any[]) {
    // Column order = course codes present in this batch, in a stable order
    const codeSet = new Map<string, string>();
    for (const sr of b.semesterResults) {
      for (const cr of sr.courseResults) codeSet.set(cr.course.code, cr.course.title);
    }
    const codes = Array.from(codeSet.keys()).sort();

    const header = ['Enrollment No. / Registration No.', 'Roll No.', 'Name of the Student'];
    for (const c of codes) header.push(`${c} Internal`, `${c} External`, `${c} Total`, `${c} Grade`);
    header.push('SGPA', 'Result');

    const rows: any[][] = [header];
    for (const sr of b.semesterResults) {
      const byCode = new Map(sr.courseResults.map((cr: any) => [cr.course.code, cr]));
      const row: any[] = [sr.student.regNumber, sr.student.rollNumber, sr.student.name];
      for (const c of codes) {
        const cr: any = byCode.get(c);
        if (!cr) { row.push('', '', '', ''); continue; }
        const absent = cr.status === 'IA' || cr.status === 'RW';
        row.push(
          cr.internalMarks ?? (cr.assignmentGrade === 'NS' ? 'NS' : ''),
          cr.externalMarks ?? (cr.endTermGrade === 'AB' ? 'ABS' : cr.endTermGrade === '—' ? '' : ''),
          cr.totalMarks ?? (absent ? cr.status : ''),
          cr.finalGrade || cr.status
        );
      }
      row.push(formatSgpa(sr.sgpa), sr.resultStatus);
      rows.push(row);
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = header.map((h, i) => ({ wch: i < 3 ? (i === 2 ? 28 : 22) : 12 }));
    // Sheet name: programme + sem + exam, Excel-safe and unique
    let nm = `${b.programme.code} ${b.semester} ${b.examinationSession}`.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim();
    let i = 2;
    const baseNm = nm;
    while (usedNames.has(nm)) nm = `${baseNm.slice(0, 25)} ${i++}`;
    usedNames.add(nm);
    XLSX.utils.book_append_sheet(wb, ws, nm);
  }

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  const stamp = new Date().toISOString().slice(0, 10);
  const first = batches[0] as any;
  const name = batchId
    ? `SSU_Marks_${first.programme.code}_Sem${first.semester}_${stamp}.xlsx`
    : `SSU_All_Marks_${stamp}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
