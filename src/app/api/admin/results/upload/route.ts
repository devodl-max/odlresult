import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { getAdminSession, isAdminRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { inspectSpreadsheet, validateMultiCourseSpreadsheet, ExcelValidationResult } from '@/lib/excel-parser';
import { checkImportPreconditions, computeReuploadDiff, importResultBatch, ImportStudentRecord } from '@/lib/result-import';
import { logAudit } from '@/lib/audit';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = /\.(xlsx|xls|csv)$/i;
const EXAM_TYPES = new Set(['REGULAR', 'BACKLOG', 'SUPPLEMENTARY', 'IMPROVEMENT']);

function groupByStudent(rows: ExcelValidationResult['processedRows']): ImportStudentRecord[] {
  const byReg = new Map<string, ImportStudentRecord>();
  for (const row of rows) {
    let student = byReg.get(row.regNumber);
    if (!student) {
      student = { regNumber: row.regNumber, rollNumber: row.rollNumber, studentName: row.studentName, dob: row.dob, courses: [] };
      byReg.set(row.regNumber, student);
    }
    student.courses.push({
      courseCode: row.courseCode,
      courseTitle: row.courseTitle,
      credits: row.credits,
      internalMarks: row.internalMarks,
      externalMarks: row.externalMarks,
      totalMarks: row.totalMarks,
      remarks: row.remarks,
      assignmentGrade: row.assignmentGrade,
      endTermGrade: row.endTermGrade,
      finalGrade: row.finalGrade,
      gradePoint: row.gradePoint,
      status: row.status,
    });
  }
  return Array.from(byReg.values());
}

function parseJson<T>(value: FormDataEntryValue | null, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session || !isAdminRole(session.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const action = String(formData.get('action') || 'VALIDATE');

    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'Spreadsheet file is required' }, { status: 400 });
    }
    const filename = path.basename(file.name || 'upload.xlsx');
    if (!ALLOWED_EXTENSIONS.test(filename)) {
      return NextResponse.json({ error: 'Upload an Excel (.xlsx / .xls) or CSV file.' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: 'File is larger than 10 MB.' }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const sheetName = (formData.get('sheetName') as string) || undefined;

    let inspection;
    try {
      inspection = inspectSpreadsheet(buffer, filename, sheetName);
    } catch {
      return NextResponse.json({ error: 'The file could not be read as a spreadsheet.' }, { status: 400 });
    }

    if (action === 'INSPECT') {
      // Suggest credits already on record for these courses, and the programme named in the sheet title
      const codes = inspection.detectedCourses.map((c) => c.courseCode);
      const known = codes.length
        ? await db.course.findMany({ where: { code: { in: codes } }, select: { code: true, credits: true } })
        : [];
      const creditsByCode = new Map(known.map((c) => [c.code, c.credits]));
      const programmes = await db.programme.findMany({ where: { status: 'ACTIVE' }, select: { code: true, name: true } });
      const title = (inspection.detected.programmeTitle || '').toLowerCase().replace(/[^a-z]/g, '');
      const suggestedProgramme = title
        ? programmes.find((p) => p.name.toLowerCase().replace(/[^a-z]/g, '') === title)?.code ||
          programmes.find((p) => {
            const name = p.name.toLowerCase().replace(/[^a-z]/g, '');
            return name && (title.includes(name) || name.includes(title));
          })?.code
        : undefined;

      return NextResponse.json({
        success: true,
        data: {
          filename: inspection.filename,
          sheetNames: inspection.sheetNames,
          selectedSheet: inspection.selectedSheet,
          isMultiCourseLayout: inspection.isMultiCourseLayout,
          totalRows: inspection.totalRows,
          studentRowsCount: inspection.studentRowsCount,
          detectedCourses: inspection.detectedCourses.map((c) => ({ ...c, credits: creditsByCode.get(c.courseCode) ?? c.credits })),
          studentMetaCols: inspection.studentMetaCols,
          headers: inspection.headers,
          detected: { ...inspection.detected, programmeCode: suggestedProgramme },
          layoutProblems: inspection.layoutProblems,
        },
      });
    }

    const metadata = parseJson<Record<string, unknown>>(formData.get('metadata'), {});
    const programmeCode = String(metadata.programmeCode || '').trim();
    const meta = {
      programmeCode,
      semester: String(metadata.semester || '').trim(),
      academicSession: String(metadata.academicSession || '').trim(),
      examSession: String(metadata.examSession || '').trim(),
      examType: EXAM_TYPES.has(String(metadata.examType).toUpperCase()) ? String(metadata.examType).toUpperCase() : 'REGULAR',
      viewType: metadata.viewType === 'MARKS' ? 'MARKS' : 'GRADE_CARD',
      batch: String(metadata.batch || '').trim(),
    } as const;

    const missing = (['programmeCode', 'semester', 'academicSession', 'examSession', 'batch'] as const).filter((k) => !meta[k]);
    if (missing.length) {
      return NextResponse.json({ error: `Fill in: ${missing.join(', ')}` }, { status: 400 });
    }
    const programme = await db.programme.findUnique({ where: { code: programmeCode } });
    if (!programme) {
      return NextResponse.json({ error: `Programme ${programmeCode} does not exist. Add it under Programmes first.` }, { status: 400 });
    }

    const creditsInput = parseJson<Record<string, unknown>>(formData.get('creditsMap'), {});
    const courseCreditsMap: Record<string, number> = {};
    for (const [code, value] of Object.entries(creditsInput)) {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0 && n <= 40) courseCreditsMap[code] = n;
    }

    const validation = validateMultiCourseSpreadsheet(inspection, { ...meta, courseCreditsMap });
    inspection.detectedCourses
      .filter((c) => courseCreditsMap[c.courseCode] === undefined)
      .forEach((c) =>
        validation.issues.push({ row: 0, courseCode: c.courseCode, field: 'credits', message: `Credits for ${c.courseCode} were not set; 4 was used.`, severity: 'warning' })
      );

    const students = groupByStudent(validation.processedRows);
    const preconditions = await checkImportPreconditions(students, meta.semester, meta.academicSession);
    if (preconditions.newStudentsMissingDob.length) {
      validation.issues.push({
        row: 0,
        field: 'dob',
        message: `${preconditions.newStudentsMissingDob.length} new student(s) have no Date of Birth in this sheet. They can't log in until you upload their DOBs under Students → Upload Dates of Birth.`,
        severity: 'warning',
      });
    }

    if (action === 'VALIDATE') {
      // When this file would overwrite existing results, show exactly what changes
      const diff =
        validation.isValid && preconditions.conflictingResults > 0
          ? await computeReuploadDiff(students, meta.semester, meta.academicSession)
          : { changes: [], changedStudents: 0, newStudents: 0 };

      return NextResponse.json({
        success: true,
        data: {
          filename: inspection.filename,
          totalRows: validation.totalRows,
          validRowsCount: validation.validRowsCount,
          studentCount: validation.studentCount,
          courseCount: validation.courseCount,
          missingDobCount: validation.missingDobCount,
          newStudentsMissingDob: preconditions.newStudentsMissingDob.length,
          existingResults: preconditions.conflictingResults,
          issues: validation.issues,
          isValid: validation.isValid,
          viewType: validation.viewType,
          previewRows: validation.processedRows.slice(0, 50),
          changeSummary: { changedStudents: diff.changedStudents, newStudents: diff.newStudents, totalChanges: diff.changes.length },
          changes: diff.changes.slice(0, 200),
        },
      });
    }

    if (action === 'IMPORT') {
      if (!validation.isValid) {
        return NextResponse.json({ error: 'Fix the errors in the sheet before importing.' }, { status: 400 });
      }

      const overwrite = formData.get('overwrite') === 'true';
      if (preconditions.conflictingResults > 0 && !overwrite) {
        return NextResponse.json({
          success: false,
          hasExisting: true,
          existingCount: preconditions.conflictingResults,
          message: `${preconditions.conflictingResults} student(s) in this file already have Semester ${meta.semester} (${meta.academicSession}) results. Replace them with this file?`,
        });
      }

      const result = await importResultBatch(
        students,
        {
          ...meta,
          programmeName: programme.name,
          department: programme.department,
          sourceFile: filename,
          uploadedBy: session.email,
          // Replaced with the actual date when the batch is published
          declarationDate: '',
        },
        { overwrite }
      );

      await logAudit({
        adminId: session.id,
        action: 'RESULT_BATCH_IMPORT',
        resource: 'RESULTS',
        details: `Imported batch ${result.batchId} (${result.studentsCount} students, ${meta.programmeCode} Sem ${meta.semester} ${meta.examSession}) from ${filename} as DRAFT${overwrite ? ' (overwrite)' : ''}`,
      });

      return NextResponse.json({ success: true, data: { ...result, status: 'DRAFT' } });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Failed to process spreadsheet upload' }, { status: 500 });
  }
}
